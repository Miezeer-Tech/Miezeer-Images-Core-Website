
import { Request, Response } from 'express';
import { db } from './db';

export const UsersController = {
  
  // POST /api/users/:id/credits/add
  addCredits: async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const { amount, cost } = req.body;

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid credit amount' });
      }

      const updateUserQuery = `
        UPDATE users 
        SET credits = credits + $1 
        WHERE id = $2 
        RETURNING id, email, role, credits, name
      `;
      const userResult = await db.query(updateUserQuery, [amount, id]);

      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      const updatedUser = userResult.rows[0];

      const logTransactionQuery = `
        INSERT INTO transactions (item_id, item_type, buyer_email, amount, status, payment_method)
        VALUES ($1, 'Credit Pack', $2, $3, 'Completed', 'Credit Card')
      `;
      await db.query(logTransactionQuery, [id, updatedUser.email, cost]);

      return res.status(200).json({ success: true, user: updatedUser });
    } catch (error) {
      console.error('Add Credits Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },

  // POST /api/users/:id/credits/deduct
  deductCredits: async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const { amount, items } = req.body;

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid deduction amount' });
      }

      const checkUserQuery = `SELECT credits, email FROM users WHERE id = $1`;
      const checkResult = await db.query(checkUserQuery, [id]);
      
      if (checkResult.rows.length === 0) return res.status(404).json({ error: 'User not found' });
      
      const user = checkResult.rows[0];
      if (user.credits < amount) {
          return res.status(400).json({ error: 'Insufficient credits' });
      }

      const updateUserQuery = `
        UPDATE users 
        SET credits = credits - $1 
        WHERE id = $2 
        RETURNING id, email, role, credits, name
      `;
      const userResult = await db.query(updateUserQuery, [amount, id]);
      const updatedUser = userResult.rows[0];

      if (items && Array.isArray(items)) {
          for (const item of items) {
             const logQuery = `
                INSERT INTO transactions (item_id, item_type, buyer_email, amount, status, payment_method)
                VALUES ($1, $2, $3, $4, 'Completed', 'Credits')
             `;
             await db.query(logQuery, [item.id, item.type || 'Asset', user.email, item.price || 0]);
          }
      }

      return res.status(200).json({ success: true, user: updatedUser });

    } catch (error) {
      console.error('Deduct Credits Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },

  // GET /api/users/:id/purchases
  getPurchases: async (req: any, res: any) => {
    try {
        const { id } = req.params;

        // 1. Get User Email
        const userQuery = `SELECT email FROM users WHERE id = $1`;
        const userRes = await db.query(userQuery, [id]);
        if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        const email = userRes.rows[0].email;

        // 2. Get Transaction IDs
        const txQuery = `
            SELECT item_id, item_type, created_at 
            FROM transactions 
            WHERE buyer_email = $1 AND status = 'Completed' AND item_type IN ('Image', 'Video')
            ORDER BY created_at DESC
        `;
        const txRes = await db.query(txQuery, [email]);
        const transactions = txRes.rows;

        if (transactions.length === 0) return res.json([]);

        // 3. Resolve Items
        const imageIds = transactions.filter((t: any) => t.item_type === 'Image').map((t: any) => t.item_id);
        const videoIds = transactions.filter((t: any) => t.item_type === 'Video').map((t: any) => t.item_id);

        let images: any[] = [];
        let videos: any[] = [];

        if (imageIds.length > 0) {
            const imgRes = await db.query(`SELECT *, 'Image' as type FROM gallery_images WHERE id = ANY($1)`, [imageIds]);
            images = imgRes.rows;
        }
        if (videoIds.length > 0) {
            const vidRes = await db.query(`SELECT *, 'Video' as type FROM videos WHERE id = ANY($1)`, [videoIds]);
            videos = vidRes.rows;
        }

        const results = transactions.map((tx: any) => {
            if (tx.item_type === 'Image') return images.find(img => img.id === tx.item_id);
            if (tx.item_type === 'Video') return videos.find(vid => vid.id === tx.item_id);
            return null;
        }).filter(Boolean);

        return res.json(results);

    } catch (error) {
        console.error("Get Purchases Error:", error);
        return res.status(500).json({ error: "Internal Server Error" });
    }
  },

  // GET /api/users/:id/saved
  getSavedItems: async (req: any, res: any) => {
      try {
          const { id } = req.params;
          const query = `SELECT item_id FROM saved_items WHERE user_id = $1`;
          const result = await db.query(query, [id]);
          return res.json(result.rows.map((r: any) => r.item_id));
      } catch (error) {
          console.error("Get Saved Error:", error);
          return res.status(500).json({ error: "Internal Server Error" });
      }
  },

  // POST /api/users/:id/saved/:itemId
  saveItem: async (req: any, res: any) => {
      try {
          const { id, itemId } = req.params;
          await db.query(
              `INSERT INTO saved_items (user_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
              [id, itemId]
          );
          return res.json({ success: true });
      } catch (error) {
          console.error("Save Item Error:", error);
          return res.status(500).json({ error: "Internal Server Error" });
      }
  },

  // DELETE /api/users/:id/saved/:itemId
  unsaveItem: async (req: any, res: any) => {
      try {
          const { id, itemId } = req.params;
          await db.query(
              `DELETE FROM saved_items WHERE user_id = $1 AND item_id = $2`,
              [id, itemId]
          );
          return res.json({ success: true });
      } catch (error) {
          console.error("Unsave Item Error:", error);
          return res.status(500).json({ error: "Internal Server Error" });
      }
  }
};

import { Request, Response } from 'express';
import { db } from './db';

export const VideosController = {
  
  // GET /api/videos
  getVideos: async (req: any, res: any) => {
    try {
      const { category, search, sort } = req.query;

      let queryText = `
        SELECT 
          id, 
          title, 
          description, 
          thumbnail_url as "thumbnail", 
          video_url as "url", 
          duration, 
          category, 
          width, 
          height, 
          price, 
          EXTRACT(EPOCH FROM created_at) * 1000 as "createdAt"
        FROM videos 
        WHERE 1=1
      `;
      
      const params: any[] = [];
      let paramCount = 1;

      if (category && category !== 'All') {
        queryText += ` AND category = $${paramCount}`;
        params.push(category);
        paramCount++;
      }
      
      if (search) {
        queryText += ` AND (title ILIKE $${paramCount} OR description ILIKE $${paramCount})`;
        params.push(`%${search}%`);
        paramCount++;
      }

      if (sort === 'Newest') {
        queryText += " ORDER BY created_at DESC";
      } else if (sort === 'Oldest') {
        queryText += " ORDER BY created_at ASC";
      } else {
        queryText += " ORDER BY created_at DESC";
      }

      const result = await db.query(queryText, params);
      return res.status(200).json(result.rows);
    } catch (error) {
      console.error('Get Videos Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }
};
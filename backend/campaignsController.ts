
import { Request, Response } from 'express';
import { db } from './db';

export const CampaignsController = {
  
  // POST /api/campaigns/:id/track
  trackMetric: async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const { type, location } = req.body; // 'impression' | 'click', location string (e.g. 'US-NY')

      if (!['impression', 'click'].includes(type)) {
        return res.status(400).json({ error: 'Invalid tracking type' });
      }

      const column = type === 'impression' ? 'impressions' : 'clicks';
      
      // Update global counter
      let query = `
        UPDATE campaigns 
        SET ${column} = ${column} + 1 
      `;

      const params = [id];

      // If location is provided, update the JSONB stats map
      // Using jsonb_set logic: coalesce to get current value or 0, increment, set back
      if (location) {
          query += `, location_stats = jsonb_set(
              COALESCE(location_stats, '{}'::jsonb), 
              ARRAY[$2], 
              (COALESCE(location_stats->>$2, '0')::int + 1)::text::jsonb, 
              true
          ) `;
          params.push(location);
      }

      query += ` WHERE id = $1`;
      
      await db.query(query, params);

      return res.status(200).json({ success: true });
    } catch (error) {
      console.error('Campaign Track Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }
};

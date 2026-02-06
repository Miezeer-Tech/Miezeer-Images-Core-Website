
import { db } from './db';

// Map frontend resource names to DB table names
const RESOURCES = {
  'images': 'gallery_images',
  'events': 'events',
  'interviews': 'interviews',
  'collections': 'collections',
  'subjects': 'subjects',
  'campaigns': 'campaigns'
};

export const DataController = {
  // Generic GET ALL
  getAll: (resource: keyof typeof RESOURCES) => async (req: any, res: any) => {
    try {
      const table = RESOURCES[resource];
      if (!table) return res.status(400).json({ error: 'Invalid resource' });

      let query = `SELECT * FROM ${table} ORDER BY created_at DESC`;
      
      // Map DB columns to frontend keys
      if (resource === 'subjects') {
         query = `SELECT id, name, role, bio, avatar, cover_image as "coverImage", is_claimed as "isClaimed", 
                  json_build_object('instagram', social_instagram, 'twitter', social_twitter, 'linkedin', social_linkedin) as socials 
                  FROM subjects ORDER BY created_at DESC`;
      } 
      else if (resource === 'events') {
         query = `SELECT *, cover_image as "coverImage", image_count as "imageCount" FROM events ORDER BY date DESC NULLS LAST, created_at DESC`;
      }
      else if (resource === 'interviews') {
         query = `SELECT *, cover_image as "coverImage", video_count as "videoCount" FROM interviews ORDER BY date DESC NULLS LAST, created_at DESC`;
      }
      else if (resource === 'images') {
         query = `SELECT *, is_generated as "isGenerated", tagged_subjects as "taggedSubjects", event_id as "eventId", collection_id as "collectionId" FROM gallery_images ORDER BY created_at DESC`;
      }
      else if (resource === 'campaigns') {
          query = `SELECT *, placement_context as "placementContext", placement_id as "placementId", ad_type as "adType", source_type as "sourceType", 
                   media_url as "mediaUrl", ad_title as "adTitle", ad_link as "adLink", ad_cta as "adCTA", 
                   start_date as "startDate", end_date as "endDate", location_stats as "locationStats" 
                   FROM campaigns ORDER BY created_at DESC`;
      }

      const result = await db.query(query);
      res.json(result.rows);
    } catch (e: any) {
      console.error(`Error getting ${resource}:`, e);
      res.status(500).json({ error: e.message });
    }
  },

  // Generic CREATE
  create: (resource: keyof typeof RESOURCES) => async (req: any, res: any) => {
    try {
      const table = RESOURCES[resource];
      const body = req.body;
      
      if (resource === 'images') {
        const { url, title, category, width, height, isGenerated, taggedSubjects, eventId, collectionId } = body;
        
        const safeTaggedSubjects = Array.isArray(taggedSubjects) ? taggedSubjects : [];

        await db.query(
          `INSERT INTO gallery_images (url, title, category, width, height, is_generated, tagged_subjects, event_id, collection_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [url, title, category, width, height, isGenerated, safeTaggedSubjects, eventId, collectionId]
        );
      } 
      else if (resource === 'events') {
        const { title, date, location, coverImage, description, slug } = body;
        await db.query(
          `INSERT INTO events (title, date, location, cover_image, description, slug) VALUES ($1, $2, $3, $4, $5, $6)`,
          [title, date, location, coverImage, description, slug]
        );
      }
      else if (resource === 'interviews') {
         const { title, date, coverImage, description, slug } = body;
         await db.query(
            `INSERT INTO interviews (title, date, cover_image, description, slug) VALUES ($1, $2, $3, $4, $5)`,
            [title, date, coverImage, description, slug]
         );
      }
      else if (resource === 'collections') {
          const { title, image, description, count } = body;
          await db.query(
            `INSERT INTO collections (title, image, description, count) VALUES ($1, $2, $3, $4)`,
            [title, image, description, count]
          );
      }
      else if (resource === 'campaigns') {
          const { name, status, placementContext, placementId, adType, sourceType, mediaUrl, adTitle, adLink, adCTA, duration, budget, startDate, endDate } = body;
          await db.query(
             `INSERT INTO campaigns (name, status, placement_context, placement_id, ad_type, source_type, media_url, ad_title, ad_link, ad_cta, duration, budget, start_date, end_date, location_stats) 
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, '{}'::jsonb)`,
             [name, status, placementContext, placementId, adType, sourceType, mediaUrl, adTitle, adLink, adCTA, duration, budget, startDate, endDate]
          );
      }
      else if (resource === 'subjects') {
          const { name, role, bio, avatar, coverImage, socials } = body;
          await db.query(
              `INSERT INTO subjects (name, role, bio, avatar, cover_image, social_instagram, social_twitter, social_linkedin) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [name, role, bio, avatar, coverImage, socials?.instagram, socials?.twitter, socials?.linkedin]
          );
      }

      res.json({ success: true });
    } catch (e: any) {
      console.error(`Error creating ${resource}:`, e);
      res.status(500).json({ error: e.message });
    }
  }
};

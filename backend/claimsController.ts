import { Request, Response } from 'express';
import { db } from './db';

export const ClaimsController = {
  
  // POST /api/claims
  createClaim: async (req: any, res: any) => {
    try {
      const { subjectId, claimantName, claimantEmail, notes, proofUrl } = req.body;

      if (!subjectId || !claimantEmail) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      const queryText = `
        INSERT INTO profile_claims 
        (subject_id, claimant_name, claimant_email, notes, proof_document_url, status)
        VALUES ($1, $2, $3, $4, $5, 'Pending')
        RETURNING id, subject_id, claimant_name, claimant_email, notes, proof_document_url, status, submitted_at
      `;
      
      const values = [subjectId, claimantName, claimantEmail, notes, proofUrl];
      const result = await db.query(queryText, values);

      return res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Create Claim Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },

  // GET /api/claims (Admin only)
  getClaims: async (req: any, res: any) => {
    try {
      // Joins subjects to get the profile name along with claim details
      const queryText = `
        SELECT 
          pc.id, 
          pc.subject_id as "subjectId", 
          s.name as "profileName",
          pc.claimant_name as "claimantName", 
          pc.claimant_email as "claimantEmail", 
          pc.status, 
          pc.notes, 
          pc.proof_document_url as "proofUrl",
          pc.submitted_at as "submittedAt"
        FROM profile_claims pc
        JOIN subjects s ON pc.subject_id = s.id
        ORDER BY pc.submitted_at DESC
      `;
      
      const result = await db.query(queryText);
      return res.status(200).json(result.rows);
    } catch (error) {
      console.error('Get Claims Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  },

  // PUT /api/claims/:id/status
  updateClaimStatus: async (req: any, res: any) => {
    try {
      const { id } = req.params;
      const { status } = req.body; // 'Approved' | 'Rejected'

      if (!['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }

      // Start Transaction logic roughly simulated via single queries or BEGIN/COMMIT if needed
      // For simplicity in this example, we execute sequentially
      
      const updateClaimQuery = `
        UPDATE profile_claims 
        SET status = $1, reviewed_at = CURRENT_TIMESTAMP 
        WHERE id = $2 
        RETURNING subject_id
      `;
      const result = await db.query(updateClaimQuery, [status, id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Claim not found' });
      }

      const subjectId = result.rows[0].subject_id;

      // If Approved, update the subjects table
      if (status === 'Approved') {
        await db.query(`UPDATE subjects SET is_claimed = TRUE WHERE id = $1`, [subjectId]);
      }

      return res.status(200).json({ success: true, status });
    } catch (error) {
      console.error('Update Claim Error:', error);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }
};
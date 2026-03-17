
import { Router } from 'express';
import { ClaimsController } from './claimsController.js';
import { VideosController } from './videosController.js';
import { DataController } from './dataController.js';
import { UsersController } from './usersController.js';
import { CampaignsController } from './campaignsController.js';
import { ProxyController } from './proxyController.js'; // Import ProxyController

export const router = Router();

// Utility Routes
router.get('/proxy-download', ProxyController.downloadAsset); // New Route

// Claims Routes
router.post('/claims', ClaimsController.createClaim);
router.get('/claims', ClaimsController.getClaims);
router.put('/claims/:id/status', ClaimsController.updateClaimStatus);

// User Routes
router.post('/users/:id/credits/add', UsersController.addCredits);
router.post('/users/:id/credits/deduct', UsersController.deductCredits);
router.get('/users/:id/purchases', UsersController.getPurchases);
router.get('/users/:id/saved', UsersController.getSavedItems);
router.post('/users/:id/saved/:itemId', UsersController.saveItem);
router.delete('/users/:id/saved/:itemId', UsersController.unsaveItem);

// Campaign Routes
router.post('/campaigns/:id/track', CampaignsController.trackMetric);

// Video Routes
router.get('/videos', VideosController.getVideos);

// Generic Data Routes
router.get('/images', DataController.getAll('images'));
router.post('/images', DataController.create('images'));

router.get('/events', DataController.getAll('events'));
router.post('/events', DataController.create('events'));

router.get('/interviews', DataController.getAll('interviews'));
router.post('/interviews', DataController.create('interviews'));

router.get('/collections', DataController.getAll('collections'));
router.post('/collections', DataController.create('collections'));

router.get('/subjects', DataController.getAll('subjects'));
router.post('/subjects', DataController.create('subjects'));

router.get('/campaigns', DataController.getAll('campaigns'));
router.post('/campaigns', DataController.create('campaigns'));

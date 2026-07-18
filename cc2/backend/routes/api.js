const { Router } = require('../lib/router');
const router = new Router();
const auth   = require('../middleware/auth');
const upload = require('../middleware/upload');
const aC     = require('../controllers/authController');
const dC     = require('../controllers/destController');
const rC     = require('../controllers/reviewController');
const adC    = require('../controllers/adminController');
const { rateLimit } = require('../lib/rateLimit');

// Auth
router.post('/auth/register', aC.register);
router.post('/auth/login',    aC.login);
router.post('/auth/refresh',  aC.refresh);
router.post('/auth/logout',   aC.logout);
router.get ('/auth/me',       auth.authenticate, aC.me);
router.put ('/auth/profile',  auth.authenticate, aC.updateProfile);

// Categories
router.get('/categories', dC.categories);

// Destinations - public
router.get('/destinations',       auth.optionalAuth, dC.list);
router.get('/destinations/:slug', auth.optionalAuth, dC.get);

// Destinations - any logged-in user can submit places
router.post('/destinations',                    auth.authenticate, upload.single('cover_image'), dC.create);
router.put ('/destinations/:id',                auth.authenticate, upload.single('cover_image'), dC.update);
router.delete('/destinations/:id',              auth.authenticate, dC.remove);
router.post('/destinations/:id/images',         auth.authenticate, upload.array('images',10), dC.addImages);
router.delete('/destinations/:id/images/:imgId',auth.authenticate, dC.deleteImage);

// User contributions
router.get('/user/contributions',   auth.authenticate, dC.myContributions);
router.get('/user/pending-edits',   auth.authenticate, dC.myPendingEdits);

// Vendor routes
router.get('/vendor/stats', auth.authenticate, auth.authorize('vendor','admin'), dC.myStats);
router.get('/vendor/shops', auth.authenticate, auth.authorize('vendor','admin'), dC.myShops);

// Shops (vendor only)
router.post  ('/shops',     auth.authenticate, auth.authorize('vendor','admin'), upload.single('cover_image'), dC.createShop);
router.put   ('/shops/:id', auth.authenticate, auth.authorize('vendor','admin'), upload.single('cover_image'), dC.updateShop);
router.delete('/shops/:id', auth.authenticate, auth.authorize('vendor','admin'), dC.deleteShop);

// Items
router.post  ('/items',     auth.authenticate, auth.authorize('vendor','admin'), upload.single('image'), dC.createItem);
router.put   ('/items/:id', auth.authenticate, auth.authorize('vendor','admin'), upload.single('image'), dC.updateItem);
router.delete('/items/:id', auth.authenticate, auth.authorize('vendor','admin'), dC.deleteItem);

// Reviews (item review supports an optional photo upload)
router.post('/reviews/place',  auth.authenticate, rC.addPlaceReview);
router.post('/reviews/shop',   auth.authenticate, rC.addShopReview);
router.post('/reviews/item',   auth.authenticate, upload.single('photo'), rC.addItemReview);
router.delete('/reviews/place/:id', auth.authenticate, rC.deletePlaceReview);

// Bookmarks
router.post('/bookmarks/toggle', auth.authenticate, rC.toggleBookmark);
router.get ('/bookmarks',        auth.authenticate, rC.myBookmarks);

// Admin
router.get ('/admin/stats',                     auth.authenticate, auth.authorize('admin'), adC.stats);
router.get ('/admin/users',                     auth.authenticate, auth.authorize('admin'), adC.listUsers);
router.put ('/admin/users/:id',                 auth.authenticate, auth.authorize('admin'), adC.updateUser);
router.get ('/admin/destinations',              auth.authenticate, auth.authorize('admin'), adC.listDestinations);
router.put ('/admin/destinations/:id/status',   auth.authenticate, auth.authorize('admin'), adC.updateDestStatus);
router.put ('/admin/destinations/:id/featured', auth.authenticate, auth.authorize('admin'), adC.toggleFeatured);
router.get ('/admin/shops',                     auth.authenticate, auth.authorize('admin'), adC.listShops);
router.put ('/admin/shops/:id/status',          auth.authenticate, auth.authorize('admin'), adC.updateShopStatus);

// Admin — pending place-edit approvals
router.get ('/admin/pending-edits',             auth.authenticate, auth.authorize('admin'), adC.listPendingEdits);
router.put ('/admin/pending-edits/:id/approve', auth.authenticate, auth.authorize('admin'), adC.approvePendingEdit);
router.put ('/admin/pending-edits/:id/reject',  auth.authenticate, auth.authorize('admin'), adC.rejectPendingEdit);

module.exports = router;

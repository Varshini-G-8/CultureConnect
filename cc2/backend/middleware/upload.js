const path = require('path');
const { createUploader } = require('../lib/multipart');

const uploadDir = path.join(__dirname, '../uploads');

// Same public API surface as the multer instance it replaces:
// upload.single('field') / upload.array('field', max)
module.exports = createUploader({ uploadDir, maxFileSize: 8 * 1024 * 1024 });

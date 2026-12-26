const path = require('path');
const fs = require('fs');
const { v2: cloudinary } = require('cloudinary');

const USE_CLOUDINARY = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
);

if (USE_CLOUDINARY) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Uploads buffer to Cloudinary when configured, otherwise to server/uploads/
async function uploadMedia(file) {
  const isVideo = file.mimetype.startsWith('video/');
  if (USE_CLOUDINARY) {
    const url = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'chat-app-mern', resource_type: 'auto' },
        (err, result) => (err ? reject(err) : resolve(result.secure_url))
      );
      stream.end(file.buffer);
    });
    return { url, type: isVideo ? 'video' : 'image', provider: 'cloudinary' };
  }
  const dir = path.join(__dirname, '..', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(file.originalname) || (isVideo ? '.mp4' : '.jpg');
  const filename = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + ext;
  fs.writeFileSync(path.join(dir, filename), file.buffer);
  return { url: '/uploads/' + filename, type: isVideo ? 'video' : 'image', provider: 'local' };
}

module.exports = { uploadMedia, USE_CLOUDINARY };

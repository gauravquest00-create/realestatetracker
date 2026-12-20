import { getCloudinary, isCloudinaryConfigured } from '../../config/cloudinary.js';
import { env } from '../../config/environment.js';

export async function uploadBufferToCloudinary(buffer, { folder = 'uploads', originalName = 'file', mimetype = '' } = {}) {
  if (!isCloudinaryConfigured()) {
    const err = new Error('Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to Backend/.env');
    err.statusCode = 503;
    throw err;
  }

  const cloudinary = getCloudinary();
  const resourceType = mimetype === 'application/pdf' ? 'raw' : 'image';

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${env.cloudinary.folder}/${folder}`,
        resource_type: resourceType,
        use_filename: true,
        unique_filename: true,
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes,
          originalName,
        });
      }
    );
    stream.end(buffer);
  });
}

export async function deleteCloudinaryAsset(publicId, resourceType = 'image') {
  if (!isCloudinaryConfigured() || !publicId) return { skipped: true };
  const cloudinary = getCloudinary();
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

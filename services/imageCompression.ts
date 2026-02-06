
export interface CompressionOptions {
  quality?: number;
  maxWidth?: number;
  maxHeight?: number;
  outputFormat?: 'image/webp' | 'image/jpeg' | 'image/png';
}

export interface CompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  width: number;
  height: number;
}

/**
 * Compresses an image file using the Browser Canvas API.
 * Converts to WebP by default and resizes if dimensions exceed max limits.
 */
export const compressImage = async (
  file: File,
  options: CompressionOptions = {}
): Promise<CompressionResult> => {
  const {
    quality = 0.85,
    maxWidth = 2400,
    maxHeight = 2400,
    outputFormat = 'image/webp'
  } = options;

  return new Promise((resolve, reject) => {
    // 1. Create image element from file
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.src = objectUrl;

    img.onload = () => {
      let width = img.width;
      let height = img.height;

      // 2. Calculate new dimensions (maintain aspect ratio)
      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }

      // 3. Draw to canvas at new size
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Failed to get canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      // 4. Convert canvas to WebP blob
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objectUrl);
          
          if (!blob) {
            reject(new Error('Canvas to Blob conversion failed'));
            return;
          }

          // 5. Create new File object
          const fileExt = outputFormat.split('/')[1];
          const newFileName = file.name.replace(/\.[^.]+$/, '') + '.' + fileExt;
          
          const compressedFile = new File([blob], newFileName, {
            type: outputFormat,
            lastModified: Date.now(),
          });

          const ratio = 1 - (compressedFile.size / file.size);

          resolve({
            file: compressedFile,
            originalSize: file.size,
            compressedSize: compressedFile.size,
            compressionRatio: parseFloat(ratio.toFixed(2)),
            width: Math.round(width),
            height: Math.round(height)
          });
        },
        outputFormat,
        quality
      );
    };

    img.onerror = (error) => {
      URL.revokeObjectURL(objectUrl);
      reject(error);
    };
  });
};

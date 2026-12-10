const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const chekFbToken = require('./midFirebaseToken');
const checkCurrentUser = require('./checkCurrentUser');
const Profile = require('../schemas/profileSchema');
const Photo = require('../schemas/photoSchema');   // ← check file name
const Video = require('../schemas/videoSchema');   // ← check file name
const User = require('../schemas/userSchema');     // ← check file name
const { bucket, admin } = require('../firebase/firebaseConfig');


const toStoragePath = (value) => {

  if (!value || typeof value !== 'string') return null;
  try {
    if (value.startsWith('gs://')) {
      return value.replace(/^gs:\/\/[^/]+\//, '');
    }
    if (value.startsWith('http')) {
      const url = new URL(value);
      
      const match = url.pathname.match(/\/o\/(.+)$/);
      if (match) return decodeURIComponent(match[1]);
      
      const parts = url.pathname.split('/').slice(2);
      return parts.length ? decodeURIComponent(parts.join('/')) : null;
    }
    return value; // already a path like "users/abc/photos/1.jpg"
  } catch {
    return null;
  }
};

const deleteFileSafe = async (value) => {
  const path = toStoragePath(value);
  if (!path) return;
  try {
    await bucket.file(path).delete();
  } catch (e) {
    if (e.code !== 404) console.warn('Storage delete failed:', path, e.message);
  }
};

// Gathers every file-like field from a Photo/Video/avatar object
const collectFiles = (doc) => {
  if (!doc) return [];
  const fields = ['filePath', 'uri', 'url', 'thumbnail', 'thumbPath', 'thumbnailPath', 'thumbnailUrl', 'posterPath'];
  return fields.map((f) => doc[f]).filter(Boolean);
};

router.route('/me')

.delete(chekFbToken, checkCurrentUser, async (req,res) => {
    try {
    if (!req.currentUser?._id) {
      return res.status(401).json({ message: 'Not authenticated' });
    }
    const userId = req.currentUser._id;

    const profile = await Profile.findOne({ user_id: userId });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });

    const photoIds = profile.gallery.map((g) => g.photo).filter(Boolean);
    const videoIds = profile.gallery.map((g) => g.video).filter(Boolean);

    // Load everything BEFORE deleting, so we still have the file paths
    const [photos, videos] = await Promise.all([
      Photo.find({ _id: { $in: photoIds } }).lean(),
      Video.find({ _id: { $in: videoIds } }).lean(),
    ]);

    const files = [
      ...photos.flatMap(collectFiles),          // photo originals + thumbnails
      ...videos.flatMap(collectFiles),          // video originals + thumbnails/posters
      ...collectFiles(profile.avatar),          // avatar uri, thumbnail, filePath
    ];
    const uniquePaths = [...new Set(files.map(toStoragePath).filter(Boolean))];

    // 1. Database
    await Promise.all([
      Photo.deleteMany({ _id: { $in: photoIds } }),
      Video.deleteMany({ _id: { $in: videoIds } }),
    ]);
    await profile.deleteOne();

    // 2. Storage: every known file
    await Promise.all(uniquePaths.map(deleteFileSafe));

    // 3. Safety net: anything else left in the user's folder (only if you store per user)
    // await bucket.deleteFiles({ prefix: `users/${req.currentUser.firebaseUid}/`, force: true });

    res.json({ message: 'Profile deleted', filesDeleted: uniquePaths.length });
  } catch (err) {
    console.error('Error deleting Profile:', err);
    res.status(500).json({ message: 'Server error' });
  }

});

module.exports = router


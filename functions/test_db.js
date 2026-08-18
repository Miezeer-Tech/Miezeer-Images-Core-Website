const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();
admin.firestore().collection('images').where('title', '==', 'DSC00479').get().then(s => {
  if (s.empty) { console.log('NO IMAGE FOUND'); process.exit(0); }
  console.log('---IMAGE DATA---');
  console.log(JSON.stringify(s.docs[0].data(), null, 2));
  console.log('----------------');
  process.exit(0);
}).catch(e => {
  console.error('ERROR DB', e);
  process.exit(1);
});

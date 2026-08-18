const rawUrl = 'https://firebasestorage.googleapis.com/v0/b/app/o/images/Aleksandra Nalepa/DSC00479.jpg?alt=media&token=xyz';
const fixed = new URL(rawUrl).toString();
console.log("Fixed:", fixed);

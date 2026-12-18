# বন্ধু লুডু — অনলাইন মাল্টিপ্লেয়ার

এই প্রজেক্টে ৪ জন পর্যন্ত আলাদা মোবাইল থেকে একই রুমে লুডু খেলতে এবং লাইভ চ্যাট করতে পারবে। খেলোয়াড়দের আলাদা অ্যাকাউন্ট/পাসওয়ার্ড বানাতে হয় না; Firebase Anonymous Authentication ব্যাকগ্রাউন্ডে ব্যবহৃত হয়।

## চালু করার ধাপ

1. https://console.firebase.google.com/ এ গিয়ে একটি Firebase project তৈরি করো।
2. Project settings → General → Your apps → Web app যোগ করে Firebase config কপি করো।
3. `app.js` ফাইলের `firebaseConfig`-এ নিজের `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId` বসাও।
4. Firebase Console → Authentication → Sign-in method থেকে **Anonymous** চালু করো।
5. Firebase Console → Realtime Database → Create Database করো।
6. Realtime Database → Rules-এ `database.rules.json` ফাইলের নিয়মগুলো বসিয়ে Publish করো।
7. ফাইলগুলো কোনো static hosting-এ প্রকাশ করো (যেমন Firebase Hosting, GitHub Pages বা Netlify)। ES module হওয়ায় `index.html` সরাসরি `file://` দিয়ে খোলা যাবে না; local server বা hosting লাগবে।
8. একই ওয়েবসাইট খুলে একজন নতুন রুম তৈরি করবে। অন্যরা নাম ও রুম কোড দিয়ে যোগ দেবে।

## গুরুত্বপূর্ণ নিরাপত্তা নোট

এটি একটি starter/demo implementation। উপরের সরল database rules-এ authenticated যে কেউ রুমের ডেটা লিখতে পারে; বাস্তব পাবলিক ব্যবহারের আগে আরও শক্ত rules, server-side validation/Cloud Functions, rate limiting, chat moderation এবং room expiry যোগ করা উচিত। রুম কোড গোপনীয় পাসওয়ার্ড নয়। কোনো ব্যক্তিগত তথ্য শেয়ার কোরো না।

## বর্তমান গেমের সীমাবদ্ধতা

- ২–৪ জন; চারটি রঙের আসন।
- ডাইস, ঘুঁটি বের করা, ঘুঁটি চালানো, প্রতিপক্ষের ঘুঁটি কাটা, জেতা এবং লাইভ চ্যাট আছে।
- এটি বেসিক লুডু রুলসের সংস্করণ; কিছু স্থানীয়/প্রতিযোগিতামূলক লুডু ভ্যারিয়েন্টের নিয়ম আলাদা হতে পারে।
- খেলোয়াড়ের ব্রাউজার বন্ধ হলে উপস্থিতি অফলাইন দেখানোর ব্যবস্থা আছে; তবে হোস্ট/খেলোয়াড় চলে গেলে রুম মুছে যায় না।

// Post-build packaging. Playwright draws icons from the project's water drop.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
 const dest=path.resolve(process.argv[2]);
 for(const f of ["manifest.webmanifest","offline.html","offline.js","offline.css","vault.js","sw.js","register.js"]){
   fs.copyFileSync(path.join(__dirname,f),path.join(dest,f));
 }
 const index=path.join(dest,"index.html");
 const original=fs.readFileSync(index,"utf8");
 const html=original.includes('src="/register.js"')?original:original.replace("</head>",`
   <meta name="theme-color" content="#103444">
   <meta name="apple-mobile-web-app-capable" content="yes">
   <link rel="apple-touch-icon" href="/water-192.png">
   <link rel="manifest" href="/manifest.webmanifest">
   <script defer src="/register.js"></script>
 </head>`);
 fs.writeFileSync(index,html);
 const b=await chromium.launch({executablePath:process.env.LT_CHROME || undefined});
 try {
   const page=await b.newPage();
   for(const size of [192,512]){
     await page.setViewportSize({width:size,height:size});
     await page.setContent(`<style>body{margin:0;background:#103444}</style><svg viewBox="0 0 100 100" width="100%"><path d="M50 13 C43 26 22 46 22 58 A28 28 0 0 0 78 58 C78 46 57 26 50 13Z" fill="#32c6e6"/><path d="M50 38 Q35 54 35 61 A15 15 0 0 0 65 61 Q65 54 50 38" fill="#103444"/><circle cx="39" cy="64" r="4" fill="white"/></svg>`);
     await page.screenshot({path:path.join(dest,"water-"+size+".png")});
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})

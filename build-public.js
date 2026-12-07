/*
 * build-public.js —— 產生「地道」的公開版（混淆版）
 *
 * 做的事：
 *   1. 讀取專案根目錄的 index.html
 *   2. 只取出遊戲那一個 <script> 的 JavaScript 內容拿去混淆
 *      （HTML、CSS、中文對話文字都不動）
 *   3. 強制當作「公開網址模式」：藏起測試捷徑、編輯器、原始碼分頁
 *   4. 多加一道門檻：擋右鍵、F12、Ctrl+Shift+I/J/C、Ctrl+U
 *   5. 輸出到 public/index.html
 *
 * 用法：  node build-public.js
 *
 * 注意：這只是把原始碼變難讀，不是真正的加密；有心人仍然能看到程式。
 */
'use strict';

const fs = require('fs');
const path = require('path');

// 載入 javascript-obfuscator：優先用 tools\ 裡的單檔版（不需要 npm install）。
// 那個單檔是瀏覽器用的 UMD 打包，裡面會參考全域的 self，所以先補一個 self。
if (typeof globalThis.self === 'undefined') globalThis.self = globalThis;
let JavaScriptObfuscator;
try {
  JavaScriptObfuscator = require(path.join(__dirname, 'tools', 'javascript-obfuscator.js'));
  console.log('使用 tools\\javascript-obfuscator.js（單檔版，免安裝）');
} catch (e) {
  // 後備：如果 tools\ 裡沒有，才退回已安裝的 npm 套件
  JavaScriptObfuscator = require('javascript-obfuscator');
  console.log('使用 node_modules 裡的 javascript-obfuscator');
}

const ROOT = __dirname;
const SRC = path.join(ROOT, 'index.html');
const OUT_DIR = path.join(ROOT, 'public');
const OUT = path.join(OUT_DIR, 'index.html');

function kb(n) { return (n / 1024).toFixed(1) + ' KB'; }

// ---- 1. 讀檔 ----------------------------------------------------------
const html = fs.readFileSync(SRC, 'utf8');

// ---- 2. 找出遊戲那一個 <script> --------------------------------------
// 整份檔案只有「一個」真正的 <script> 標籤（第 892 行），其餘出現的
// '<script>' 字樣都是 JavaScript 字串字面值。因此：
//   第一個 <script>  =  遊戲腳本開頭
//   最後一個 </script> =  遊戲腳本結尾
const openTag = '<script>';
const closeTag = '</script>';
const openIdx = html.indexOf(openTag);
const closeIdx = html.lastIndexOf(closeTag);
if (openIdx < 0 || closeIdx < 0 || closeIdx <= openIdx) {
  console.error('找不到遊戲的 <script> 區塊，停止。');
  process.exit(1);
}
const before = html.slice(0, openIdx + openTag.length); // 含 <script>
let scriptSrc = html.slice(openIdx + openTag.length, closeIdx);
const after = html.slice(closeIdx); // 以 </script> 開頭，含 </body></html>

// 保險：遊戲腳本裡應該要有 GAME_VERSION
if (scriptSrc.indexOf('GAME_VERSION') < 0) {
  console.error('取出的 <script> 不像是遊戲腳本（找不到 GAME_VERSION），停止。');
  process.exit(1);
}

// ---- 3. 混淆前先做字串替換：強制公開網址模式 --------------------------
// 原本：const PUBLIC_SITE=/github\.io$/i.test(location.hostname)&&!/[?&]dev\b/i.test(location.search);
// 公開版一律當成公開網址，不管是從什麼網址或本機檔案打開
const pubRe = /const\s+PUBLIC_SITE\s*=[^;]*;/;
if (!pubRe.test(scriptSrc)) {
  console.error('找不到 PUBLIC_SITE 這一行，停止（遊戲程式可能改過結構）。');
  process.exit(1);
}
scriptSrc = scriptSrc.replace(pubRe, 'const PUBLIC_SITE=true;');

// ---- 4. 混淆 ----------------------------------------------------------
// 設定走「穩定」路線：不改全域名稱、開字串陣列、關控制流程平坦化
// （檔案很大，controlFlowFlattening 太重會明顯變慢、變大）
console.log('開始混淆遊戲腳本…（檔案很大，請稍等）');
const t0 = Date.now();
const result = JavaScriptObfuscator.obfuscate(scriptSrc, {
  compact: true,
  renameGlobals: false,            // 不改全域名稱（穩定）
  controlFlowFlattening: false,    // 關掉（太重）
  deadCodeInjection: false,        // 關掉（會變大變慢）
  stringArray: true,               // 開字串陣列
  stringArrayThreshold: 0.75,
  stringArrayEncoding: [],         // 不額外編碼字串（保留中文、保持穩定與速度）
  splitStrings: false,
  numbersToExpressions: false,
  simplify: true,
  unicodeEscapeSequence: false,    // 不要把中文轉成 \u，檔案才不會爆大
  identifierNamesGenerator: 'mangled', // 用短名字（a、b、c…），檔案才不會爆大
  selfDefending: false,            // 關掉（會讓格式化後整個壞掉，也會拖慢）
  debugProtection: false,          // 擋 F12 另外用下面那段輕量的 guard
  disableConsoleOutput: false
});
const obfuscated = result.getObfuscatedCode();
console.log('混淆完成，耗時 ' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒');

// ---- 5. 多一道門檻的小腳本（不混淆，獨立一段）------------------------
// 只是提高隨手查看原始碼的門檻，不是真正的防護。
const guard = `<script>
/* 公開版：擋右鍵與開發者工具快捷鍵（僅提高門檻，非真正防護） */
(function(){
  'use strict';
  try{
    document.addEventListener('contextmenu',function(e){e.preventDefault();},{capture:true});
    document.addEventListener('keydown',function(e){
      var k=(e.key||'').toLowerCase();
      // F12
      if(e.key==='F12'){e.preventDefault();return;}
      // Ctrl+Shift+I / J / C（開發者工具、主控台、選取元素）
      if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(k==='i'||k==='j'||k==='c')){e.preventDefault();return;}
      // Ctrl+U（檢視原始碼）
      if((e.ctrlKey||e.metaKey)&&k==='u'){e.preventDefault();return;}
    },{capture:true});
  }catch(err){}
})();
</script>`;

// ---- 6. 組回去並把 guard 塞在 </body> 前 ----------------------------
let afterWithGuard = after.replace('</body>', guard + '\n</body>');
if (afterWithGuard === after) {
  // 保底：萬一找不到 </body>，就接在遊戲腳本後面
  afterWithGuard = after + '\n' + guard;
}

const outHtml = before + '\n' + obfuscated + '\n' + afterWithGuard;

// ---- 7. 寫檔並回報大小 ------------------------------------------------
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT, outHtml, 'utf8');

const srcBytes = Buffer.byteLength(html, 'utf8');
const outBytes = Buffer.byteLength(outHtml, 'utf8');
console.log('');
console.log('完成！輸出：' + OUT);
console.log('  原版 index.html ：' + kb(srcBytes) + '  (' + srcBytes + ' bytes)');
console.log('  公開版 index.html：' + kb(outBytes) + '  (' + outBytes + ' bytes)');
console.log('  差異：' + (outBytes >= srcBytes ? '+' : '') + kb(outBytes - srcBytes) +
  '  (' + ((outBytes / srcBytes - 1) * 100).toFixed(1) + '%)');

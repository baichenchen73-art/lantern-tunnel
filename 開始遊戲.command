#!/bin/bash
# 地道：Mac 用的「開始遊戲」（在 Finder 裡雙擊執行）
# 做的事和 Windows 的 開始遊戲.bat 一樣：
#   1. 從私人儲存庫 lantern-tunnel-src 下載最新版（git pull）
#   2. 有裝 Node.js 就用獨立視窗（Electron）開遊戲，沒有就用瀏覽器開
# 如果這個檔案不在遊戲資料夾裡，會先把遊戲下載到「家目錄/tunnel-game」。

SRC="https://github.com/baichenchen73-art/lantern-tunnel-src.git"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
printf '\033]0;地道\007'

pause_exit() { echo; read -r -n 1 -s -p "按任意鍵關閉這個視窗……"; echo; exit "${1:-0}"; }

cd "$(dirname "$0")" || pause_exit 1

# 需要 git（Mac 第一次用會跳出「安裝開發者工具」的視窗）
if ! xcode-select -p >/dev/null 2>&1 && ! command -v git >/dev/null 2>&1; then
  echo "這台 Mac 還沒有 git。等一下會跳出「安裝指令列開發者工具」的視窗，請按「安裝」。"
  echo "裝好之後，再雙擊一次這個檔案。"
  xcode-select --install >/dev/null 2>&1
  pause_exit 1
fi

# 有裝 GitHub CLI 而且登入過，就讓 git 用它的登入資料（不用另外輸入權杖）
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  gh auth setup-git >/dev/null 2>&1
fi

# 不在遊戲資料夾裡：下載（或沿用）家目錄裡的 tunnel-game
if [ ! -d .git ]; then
  GAME="$HOME/tunnel-game"
  if [ ! -d "$GAME/.git" ]; then
    echo "第一次使用，正在把遊戲下載到 $GAME ……"
    echo "（如果要求輸入 GitHub 的 Username 和 Password：Username 打你的 GitHub 帳號，"
    echo "  Password 要貼 GitHub 的 Personal access token，不是登入密碼。輸入時畫面不會顯示字。）"
    if ! git clone "$SRC" "$GAME"; then
      echo
      echo "下載失敗：可能沒有網路，或是還沒登入 GitHub（私人儲存庫要先登入才能下載）。"
      pause_exit 1
    fi
  fi
  cd "$GAME" || pause_exit 1
fi

# 下載來源一律改成私人儲存庫
CUR="$(git remote get-url origin 2>/dev/null)"
if [ -n "$CUR" ] && [ "$CUR" != "$SRC" ]; then
  echo "下載來源改成私人儲存庫 lantern-tunnel-src……"
  git remote set-url origin "$SRC"
fi

echo "正在下載最新版……"
if ! git pull --ff-only origin main; then
  echo "無法更新（可能沒有網路、還沒登入 GitHub，或這台電腦上有還沒推上去的修改），先用目前的版本開啟。"
fi

# 有 Node.js：用獨立視窗開
if command -v npm >/dev/null 2>&1; then
  if [ ! -d node_modules/electron ]; then
    echo "第一次使用，正在安裝遊戲視窗，約需 1～2 分鐘……"
    npm install
  fi
  if [ -d node_modules/electron ]; then
    echo "開啟遊戲中。關掉遊戲視窗後，這個視窗就可以關了。"
    npm start
    exit 0
  fi
fi

# 沒有 Node.js：用預設瀏覽器開
echo "用瀏覽器開啟遊戲。"
open "index.html"
exit 0

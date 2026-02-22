// 背景脚本 - 目前主要用于接收消息
// 右键菜单功能已移除，改为选中文本自动显示悬浮面板

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "openPopup") {
    sendResponse({ success: true });
  }
});

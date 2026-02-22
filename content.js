// 快捷按钮
let quickButton = null;
let currentSelection = "";
let currentSelectionRange = null;
let aiPanel = null;
let isLoading = false;
let abortController = null; // 用于取消网络请求

// 创建快捷按钮
function createQuickButton() {
  if (quickButton) return;

  quickButton = document.createElement("div");
  quickButton.id = "ai-quick-button";
  quickButton.innerHTML = `
    <div class="quick-btn-content">
      <span class="quick-btn-icon">💡</span>
      <span class="quick-btn-text">Glimpse</span>
    </div>
  `;

  document.body.appendChild(quickButton);

  // 点击快捷按钮直接调用 AI
  quickButton.addEventListener("click", (e) => {
    e.stopPropagation();
    handleQuickButton();
  });

  // 点击外部关闭
  document.addEventListener("click", (e) => {
    if (quickButton && !quickButton.contains(e.target)) {
      const selection = window.getSelection();
      if (selection.toString().trim() === "") {
        hideQuickButton();
      }
    }
  });
}

// 显示快捷按钮
function showQuickButton() {
  if (!quickButton) createQuickButton();

  const selection = window.getSelection();
  if (!selection.rangeCount || selection.rangeCount === 0) {
    return;
  }

  const range = selection.getRangeAt(0);
  let rect;
  try {
    rect = range.getBoundingClientRect();
  } catch (e) {
    // 在跨域 iframe 中可能出错
    console.warn("无法获取选区位置:", e);
    return;
  }

  // 检查是否在可见视口中
  if (rect.width === 0 || rect.height === 0) {
    return;
  }

  const scrollY = window.pageYOffset || document.documentElement.scrollTop;
  const scrollX = window.pageXOffset || document.documentElement.scrollLeft;

  // 获取按钮实际尺寸
  const buttonRect = quickButton.getBoundingClientRect();
  const buttonWidth = buttonRect.width || 110;
  const buttonHeight = buttonRect.height || 40;

  // 默认显示在选中文本下方，距离 6px
  let top = rect.bottom + scrollY + 6;
  let left = rect.left + scrollX + (rect.width - buttonWidth) / 2;

  // 检查是否超出屏幕底部
  const viewportHeight = window.innerHeight;
  const spaceBelow = viewportHeight - rect.bottom;

  if (spaceBelow < buttonHeight + 20) {
    // 下方空间不足，显示在选中文本上方
    top = rect.top + scrollY - buttonHeight - 6;
  }

  // 水平边界检查
  if (left < scrollX + 10) {
    left = scrollX + 10;
  }
  if (left + buttonWidth > scrollX + window.innerWidth - 10) {
    left = scrollX + window.innerWidth - buttonWidth - 10;
  }

  quickButton.style.top = top + "px";
  quickButton.style.left = left + "px";
  quickButton.style.display = "flex";
  quickButton.classList.add("quick-btn-visible");

  // 保存选中文本和范围
  currentSelection = selection.toString().trim();
  currentSelectionRange = range;
}

// 隐藏快捷按钮
function hideQuickButton() {
  if (quickButton) {
    quickButton.classList.remove("quick-btn-visible");
    setTimeout(() => {
      if (quickButton && !quickButton.classList.contains("quick-btn-visible")) {
        quickButton.style.display = "none";
      }
    }, 200);
  }
}

// 创建 AI 面板
function createAIPanel() {
  if (aiPanel) return;

  aiPanel = document.createElement("div");
  aiPanel.id = "ai-helper-panel";
  aiPanel.className = "ai-panel-hidden";
  aiPanel.innerHTML = `
    <div class="ai-panel-arrow"></div>
    <div class="ai-panel-content">
      <div class="ai-panel-header">
        <div class="ai-header-left">
          <div class="ai-icon">💡</div>
          <span class="ai-panel-title">Glimpse</span>
        </div>
        <button class="ai-close-btn" title="关闭">×</button>
      </div>

      <div class="ai-panel-body">
        <div class="ai-selected-section">
          <div class="ai-section-label">选中内容</div>
          <div class="ai-selected-text" id="aiSelectedText"></div>
        </div>

        <div class="ai-answer-section">
          <div class="ai-section-label">洞见</div>
          <div class="ai-answer-content" id="aiAnswerContent"></div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(aiPanel);

  // 绑定关闭按钮
  aiPanel.querySelector(".ai-close-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    closeAIPanel();
  });

  // 绑定拖动功能
  initDrag();

  // 点击面板阻止冒泡
  aiPanel.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  // 点击外部关闭面板
  document.addEventListener("click", (e) => {
    if (aiPanel && !aiPanel.contains(e.target) && !e.target.closest("#ai-helper-panel")) {
      closeAIPanel();
    }
  });
}

// 初始化拖动功能
function initDrag() {
  const header = aiPanel.querySelector(".ai-panel-header");
  if (!header) {
    console.error("无法找到面板头部");
    return;
  }

  let isDragging = false;
  let startX, startY;
  let startLeft, startTop;
  let isUserPositioned = false; // 标记用户是否手动拖动过

  header.style.cursor = "move";

  header.addEventListener("mousedown", (e) => {
    // 只有点击头部才能拖动
    if (e.target.closest(".ai-close-btn")) return;

    isDragging = true;
    isUserPositioned = true; // 标记用户手动拖动过
    startX = e.clientX;
    startY = e.clientY;
    startLeft = aiPanel.offsetLeft || 0;
    startTop = aiPanel.offsetTop || 0;

    header.style.cursor = "grabbing";
    e.preventDefault();
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDragging || !aiPanel) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    let newLeft = startLeft + dx;
    let newTop = startTop + dy;

    // 边界检查
    const panelWidth = aiPanel.offsetWidth || 340;
    const panelHeight = aiPanel.offsetHeight || 200;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const scrollX = window.pageXOffset || document.documentElement.scrollLeft;
    const scrollY = window.pageYOffset || document.documentElement.scrollTop;

    // 确保不超出视口
    if (newLeft < scrollX) newLeft = scrollX;
    if (newLeft + panelWidth > scrollX + viewportWidth) {
      newLeft = scrollX + viewportWidth - panelWidth;
    }
    if (newTop < scrollY) newTop = scrollY;
    if (newTop + panelHeight > scrollY + viewportHeight) {
      newTop = scrollY + viewportHeight - panelHeight;
    }

    aiPanel.style.left = newLeft + "px";
    aiPanel.style.top = newTop + "px";
  });

  document.addEventListener("mouseup", () => {
    if (isDragging) {
      isDragging = false;
      if (header) {
        header.style.cursor = "move";
      }
    }
  });

  // 暴露方法检查是否用户手动定位
  aiPanel.isUserPositioned = () => isUserPositioned;
  aiPanel.resetUserPositioned = () => {
    isUserPositioned = false;
  };
}

// 打开 AI 面板
function openAIPanel() {
  createAIPanel();

  // 确保面板可见
  aiPanel.style.display = "block";

  // 重置用户定位标记
  if (aiPanel.resetUserPositioned) {
    aiPanel.resetUserPositioned();
  }

  // 隐藏快捷按钮
  hideQuickButton();

  // 显示选中的文本（使用 textContent 防止 XSS）
  const selectedText = document.getElementById("aiSelectedText");
  if (selectedText) {
    selectedText.textContent = currentSelection || "";
  }

  // 清空回答区域
  const answerContent = document.getElementById("aiAnswerContent");
  answerContent.innerHTML = '';

  // 显示面板
  aiPanel.classList.remove("ai-panel-hidden");
  aiPanel.classList.add("ai-panel-visible");

  // 只有在用户未手动拖动时才自动定位
  if (!aiPanel.isUserPositioned || !aiPanel.isUserPositioned()) {
    updatePanelPosition();
  }

  // 更新面板大小
  updatePanelSize();
}

// 关闭 AI 面板
function closeAIPanel() {
  if (aiPanel) {
    aiPanel.classList.remove("ai-panel-visible");
    aiPanel.classList.add("ai-panel-hidden");
    // 如果正在加载，取消请求
    if (isLoading && abortController) {
      abortController.abort();
    }
    // 不隐藏 display，这样下次打开时不会出现问题
  }
}

// 计算面板位置
function calculatePanelPosition() {
  if (!currentSelectionRange) return { top: 0, left: 0 };

  let rect;
  try {
    rect = currentSelectionRange.getBoundingClientRect();
  } catch (e) {
    console.warn("无法获取选区位置:", e);
    return { top: 0, left: 0 };
  }

  // 检查选区是否有效
  if (!rect || rect.width === 0 && rect.height === 0) {
    return { top: 0, left: 0 };
  }

  const scrollY = window.pageYOffset || document.documentElement.scrollTop;
  const scrollX = window.pageXOffset || document.documentElement.scrollLeft;
  const panelWidth = 340;
  const panelHeight = aiPanel ? aiPanel.offsetHeight : 200;

  const viewportHeight = window.innerHeight;
  const viewportWidth = window.innerWidth;

  // 计算可用空间
  const spaceBelow = viewportHeight - rect.bottom - 20;
  const spaceAbove = rect.top - 20;

  // 判断显示在上方还是下方
  const showAbove = spaceBelow < 150 || spaceAbove > spaceBelow;

  let top;
  if (showAbove) {
    // 显示在上方
    top = rect.top + scrollY - panelHeight - 8;
  } else {
    // 显示在下方
    top = rect.bottom + scrollY + 8;
  }

  // 确保不超出屏幕顶部
  if (top < scrollY + 10) {
    top = scrollY + 10;
  }

  // 确保不超出屏幕底部
  if (top + panelHeight > scrollY + viewportHeight - 10) {
    top = scrollY + viewportHeight - panelHeight - 10;
  }

  // 计算水平位置（居中对齐选中文本）
  let left = rect.left + scrollX + (rect.width - panelWidth) / 2;

  // 水平边界检查
  if (left < scrollX + 10) {
    left = scrollX + 10;
  }
  if (left + panelWidth > scrollX + viewportWidth - 10) {
    left = scrollX + viewportWidth - panelWidth - 10;
  }

  return { top, left };
}

// 更新面板位置
function updatePanelPosition() {
  if (!aiPanel || !aiPanel.classList.contains("ai-panel-visible")) return;

  const { top, left } = calculatePanelPosition();
  aiPanel.style.top = top + "px";
  aiPanel.style.left = left + "px";
}

// 更新面板大小
function updatePanelSize() {
  if (!aiPanel) return;

  // 面板宽度固定
  aiPanel.style.width = "340px";

  // 获取面板主体内容的高度
  const panelBody = aiPanel.querySelector(".ai-panel-body");
  const header = aiPanel.querySelector(".ai-panel-header");

  if (panelBody && header) {
    try {
      const contentHeight = panelBody.scrollHeight || 0;
      const headerHeight = header.offsetHeight || 0;

      // 计算当前视口的可用高度
      const viewportHeight = window.innerHeight;
      const scrollY = window.pageYOffset || document.documentElement.scrollTop;

      let selectionRect;
      if (currentSelectionRange) {
        try {
          selectionRect = currentSelectionRange.getBoundingClientRect();
        } catch (e) {
          // 无法获取选区位置，使用默认值
          selectionRect = { top: 0, bottom: viewportHeight };
        }
      } else {
        selectionRect = { top: 0, bottom: viewportHeight };
      }

      // 计算可用空间
      const spaceBelow = viewportHeight - selectionRect.bottom - 20;
      const spaceAbove = selectionRect.top - 20;

      // 判断应该显示在上方还是下方
      let showAbove = false;
      let availableSpace = spaceBelow;

      // 如果下方空间不足或者上方空间更大，显示在上方
      if (spaceBelow < 150 || spaceAbove > spaceBelow) {
        showAbove = true;
        availableSpace = spaceAbove;
      }

      // 设置面板最大高度（不超过可用空间，也不超过 400px）
      const maxPanelHeight = Math.max(Math.min(availableSpace, 400) - 20, 100);
      const maxHeight = Math.max(maxPanelHeight - headerHeight - 28, 60); // 减去头部和 padding

      // 如果内容超过最大高度，设置最大高度并启用滚动
      if (contentHeight > maxHeight && maxHeight > 60) {
        panelBody.style.maxHeight = maxHeight + "px";
        panelBody.style.overflowY = "auto";
      } else {
        panelBody.style.maxHeight = "none";
        panelBody.style.overflowY = "visible";
      }

      // 如果显示位置改变，需要重新定位
      if (showAbove && !aiPanel.dataset.showAbove) {
        aiPanel.dataset.showAbove = "true";
        updatePanelPosition();
      } else if (!showAbove && aiPanel.dataset.showAbove) {
        aiPanel.dataset.showAbove = "";
        updatePanelPosition();
      }
    } catch (e) {
      console.error("更新面板大小时出错:", e);
    }
  }
}

// 处理快捷按钮点击
async function handleQuickButton() {
  if (isLoading) return;

  // 如果有正在进行的请求，先取消它
  if (abortController) {
    abortController.abort();
  }

  // 创建新的 AbortController
  abortController = new AbortController();

  // 获取配置的系统提示词
  const config = await chrome.storage.sync.get({
    systemPrompt: ""
  });

  // 打开面板
  openAIPanel();

  // 显示加载状态
  isLoading = true;
  const answerContent = document.getElementById("aiAnswerContent");
  if (answerContent) {
    answerContent.innerHTML = '<div class="ai-loading"><div class="ai-spinner"></div><div class="ai-loading-text">Glimpse 正在生成洞见...</div></div>';
  }

  // 更新面板大小
  updatePanelSize();

  try {
    // 获取 API 配置
    const apiConfig = await chrome.storage.sync.get({
      apiUrl: "https://api.openai.com/v1/chat/completions",
      apiKey: "",
      model: "gpt-3.5-turbo"
    });

    if (!apiConfig.apiKey) {
      if (answerContent) {
        answerContent.innerHTML = `
          <div class="ai-error">
            <div class="ai-error-icon">⚠️</div>
            <div class="ai-error-text">请先配置 API Key</div>
            <div class="ai-error-tip">点击浏览器工具栏中的插件图标进行配置</div>
          </div>
        `;
      }
      updatePanelSize();
      return;
    }

    // 构建消息
    const messages = [];

    if (config.systemPrompt) {
      messages.push({
        role: "system",
        content: config.systemPrompt
      });
    }

    messages.push({
      role: "user",
      content: currentSelection
    });

    // 设置请求超时（60秒）
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error("请求超时，请稍后重试")), 60000);
    });

    // 调用 API（流式输出）
    const fetchPromise = fetch(apiConfig.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiConfig.apiKey}`
      },
      body: JSON.stringify({
        model: apiConfig.model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 2000,
        stream: true // 启用流式输出
      }),
      signal: abortController.signal
    });

    // 使用 Promise.race 处理超时
    const response = await Promise.race([fetchPromise, timeoutPromise]);

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "API 请求失败");
    }

    // 处理流式响应
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullAnswer = "";

    // 初始化显示
    if (answerContent) {
      answerContent.innerHTML = "";
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // 解码数据块
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);

          if (data === "[DONE]") {
            continue;
          }

          try {
            const json = JSON.parse(data);
            const content = json.choices[0]?.delta?.content;

            if (content) {
              fullAnswer += content;

              // 实时更新显示
              if (answerContent) {
                answerContent.innerHTML = formatAIResponse(fullAnswer);
              }

              // 定期更新面板大小（避免过于频繁）
              // 只有在用户未手动拖动时才更新位置
              if (fullAnswer.length % 50 === 0) {
                updatePanelSize();
                if (!aiPanel.isUserPositioned || !aiPanel.isUserPositioned()) {
                  updatePanelPosition();
                }
              }
            }
          } catch (e) {
            // 忽略解析错误
          }
        }
      }
    }

    // 最终更新（只更新大小，不更新位置）
    updatePanelSize();
    // 只有在用户未手动拖动时才更新位置
    if (!aiPanel.isUserPositioned || !aiPanel.isUserPositioned()) {
      updatePanelPosition();
    }

  } catch (error) {
    // 如果是主动取消的错误，不显示
    if (error.name === 'AbortError') {
      return;
    }

    if (answerContent) {
      // 转义错误消息中的 HTML 特殊字符
      const safeMessage = (error.message || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      answerContent.innerHTML = `
        <div class="ai-error">
          <div class="ai-error-icon">❌</div>
          <div class="ai-error-text">请求失败</div>
          <div class="ai-error-message">${safeMessage}</div>
        </div>
      `;
    }
    updatePanelSize();
  } finally {
    isLoading = false;
    abortController = null;
  }
}

// 格式化 AI 回答
function formatAIResponse(text) {
  if (!text) return "";

  try {
    let formatted = text
      .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre class="ai-code-block"><code>$2</code></pre>')
      .replace(/`([^`]+)`/g, '<code class="ai-inline-code">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/^### (.+)$/gm, '<h3 class="ai-heading">$1</h3>')
      .replace(/^## (.+)$/gm, '<h2 class="ai-heading">$1</h2>')
      .replace(/^# (.+)$/gm, '<h1 class="ai-heading">$1</h1>')
      .replace(/^- (.+)$/gm, '<li class="ai-list-item">$1</li>')
      .replace(/^(\d+)\. (.+)$/gm, '<li class="ai-list-item">$2</li>')
      .replace(/\n/g, '<br>');

    return formatted;
  } catch (e) {
    // 格式化失败时返回纯文本
    return text.replace(/\n/g, '<br>');
  }
}

// 监听选择变化
let selectionTimeout = null;

document.addEventListener("selectionchange", () => {
  clearTimeout(selectionTimeout);

  selectionTimeout = setTimeout(() => {
    const selection = window.getSelection();
    const selectedText = selection.toString().trim();

    // 检查选区是否存在且有效
    if (!selection || !selection.rangeCount || selection.rangeCount === 0) {
      hideQuickButton();
      return;
    }

    // 检查文本长度（1-5000字符）
    if (selectedText && selectedText.length > 0 && selectedText.length <= 5000) {
      showQuickButton();
    } else {
      hideQuickButton();
    }
  }, 300);
});

// 监听窗口滚动，更新位置
window.addEventListener("scroll", () => {
  const selection = window.getSelection();
  if (selection.toString().trim() === "") {
    hideQuickButton();
    closeAIPanel();
  } else {
    // 只有面板可见时才更新位置
    if (aiPanel && aiPanel.classList.contains("ai-panel-visible")) {
      // 只有在用户未手动拖动时才自动更新位置
      if (!aiPanel.isUserPositioned || !aiPanel.isUserPositioned()) {
        updatePanelPosition();
      }
    }
    // 更新快捷按钮位置
    showQuickButton();
  }
});

// 监听窗口大小变化
window.addEventListener("resize", () => {
  // 只有面板可见时才更新位置
  if (aiPanel && aiPanel.classList.contains("ai-panel-visible")) {
    // 只有在用户未手动拖动时才自动更新位置
    if (!aiPanel.isUserPositioned || !aiPanel.isUserPositioned()) {
      updatePanelPosition();
    }
    // 更新面板大小
    updatePanelSize();
  }
  // 如果有选中的文本，更新按钮位置
  const selection = window.getSelection();
  if (selection.toString().trim() !== "" && quickButton) {
    showQuickButton();
  }
});

// 页面加载时恢复配置
document.addEventListener("DOMContentLoaded", async () => {
  const config = await chrome.storage.sync.get({
    apiUrl: "https://api.openai.com/v1/chat/completions",
    apiKey: "",
    model: "gpt-3.5-turbo",
    systemPrompt: ""
  });

  document.getElementById("apiUrl").value = config.apiUrl;
  document.getElementById("apiKey").value = config.apiKey;
  document.getElementById("model").value = config.model;
  document.getElementById("systemPrompt").value = config.systemPrompt;
});

// 切换 API Key 显示/隐藏
document.getElementById("toggleApiKey").addEventListener("click", () => {
  const apiKeyInput = document.getElementById("apiKey");
  if (apiKeyInput.type === "password") {
    apiKeyInput.type = "text";
  } else {
    apiKeyInput.type = "password";
  }
});

// 保存配置
document.getElementById("saveConfig").addEventListener("click", async () => {
  const config = {
    apiUrl: document.getElementById("apiUrl").value.trim(),
    apiKey: document.getElementById("apiKey").value.trim(),
    model: document.getElementById("model").value.trim(),
    systemPrompt: document.getElementById("systemPrompt").value.trim()
  };

  if (!config.apiUrl) {
    showStatus("请输入 API 地址", "error");
    return;
  }

  if (!config.apiKey) {
    showStatus("请输入 API Key", "error");
    return;
  }

  if (!config.model) {
    showStatus("请输入模型名称", "error");
    return;
  }

  try {
    await chrome.storage.sync.set(config);
    showStatus("配置已保存！", "success");
  } catch (error) {
    showStatus("保存失败: " + error.message, "error");
  }
});

// 测试 API
document.getElementById("testApi").addEventListener("click", async () => {
  const config = {
    apiUrl: document.getElementById("apiUrl").value.trim(),
    apiKey: document.getElementById("apiKey").value.trim(),
    model: document.getElementById("model").value.trim(),
    systemPrompt: document.getElementById("systemPrompt").value.trim()
  };

  const testPrompt = document.getElementById("testPrompt").value.trim();

  if (!config.apiKey) {
    showTestResult("请先配置 API Key", "error");
    return;
  }

  if (!testPrompt) {
    showTestResult("请输入测试问题", "error");
    return;
  }

  // 显示加载状态
  showTestResult("正在测试 API 连接...", "loading");

  try {
    const messages = [];

    if (config.systemPrompt) {
      messages.push({
        role: "system",
        content: config.systemPrompt
      });
    }

    messages.push({
      role: "user",
      content: testPrompt
    });

    const response = await fetch(config.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 500
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "API 请求失败");
    }

    const data = await response.json();
    const answer = data.choices[0].message.content;

    showTestResult("✓ 测试成功！\n\n" + answer, "success");

  } catch (error) {
    showTestResult("✗ 测试失败: " + error.message, "error");
  }
});

// 显示状态消息
function showStatus(message, type) {
  const statusElement = document.getElementById("statusMessage");
  statusElement.textContent = message;
  statusElement.className = "status-message show " + type;

  setTimeout(() => {
    statusElement.classList.remove("show");
  }, 3000);
}

// 显示测试结果
function showTestResult(message, type) {
  const testResult = document.getElementById("testResult");
  testResult.textContent = message;
  testResult.className = "test-result " + type;

  if (type === "loading") {
    testResult.style.display = "block";
  }
}

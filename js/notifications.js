/**
 * 成长手账 - 消息推送提醒模块
 * 使用 Service Worker + Notification API 实现本地定时通知
 * iOS 16.4+ 添加到主屏幕后生效
 */

// 提醒设置存储 key
const NOTIFY_SETTINGS_KEY = 'growth-journal-notify-settings';

// 默认设置
const DEFAULT_SETTINGS = {
  enabled: false,
  dailyTime: '20:00',
  title: '🌸 该写日记啦～',
  body: '今天发生了什么有趣的事？记录下来吧！',
  lastTriggerDate: null  // 上次触发的日期（防止重复）
};

// 内存中的定时器
let dailyTimer = null;

/**
 * 请求通知权限
 */
async function requestNotifyPermission() {
  if (!('Notification' in window)) {
    alert('你的浏览器不支持通知功能');
    return;
  }
  
  if (!('serviceWorker' in navigator)) {
    alert('需要先添加到主屏幕才能使用通知');
    return;
  }
  
  // iOS 需要先添加到主屏幕才能用通知
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const isStandalone = window.navigator.standalone === true || 
                      window.matchMedia('(display-mode: standalone)').matches;
  if (isIOS && !isStandalone) {
    alert('⚠️ 需要先添加到主屏幕才能使用通知：\n\n1. Safari 打开应用\n2. 点底部分享按钮\n3. 添加到主屏幕\n4. 再打开桌面上的 🌸成长手账\n5. 回到设置页开启通知');
    return;
  }
  
  const permission = await Notification.requestPermission();
  
  if (permission === 'granted') {
    saveNotifySettings({ enabled: true });
    scheduleDailyNotify();
    showToast('🔔 通知已开启！');
  } else if (permission === 'denied') {
    alert('通知权限被拒绝了。请在 设置 → 通知中心 中重新允许。');
  }
}

/**
 * 初始化通知模块（App 启动时调用）
 */
function initNotifyModule() {
  const settings = getNotifySettings();
  
  // 更新 UI
  updateNotifyUI(settings);
  
  // 如果已开启且有权限，安排定时器
  if (settings.enabled && Notification.permission === 'granted') {
    scheduleDailyNotify();
  }
}

/**
 * 更新设置页 UI
 */
function updateNotifyUI(settings) {
  const statusEl = document.getElementById('notifyStatus');
  const permArea = document.getElementById('notifyPermissionArea');
  const configArea = document.getElementById('notifyConfigArea');
  
  if (!statusEl) return;
  
  if (Notification.permission === 'granted') {
    statusEl.textContent = '✅ 已开启';
    statusEl.style.background = '#e8f5e9';
    statusEl.style.color = '#2e7d32';
    permArea.style.display = 'none';
    configArea.style.display = 'block';
    
    // 回填设置
    document.getElementById('notifyTime').value = settings.dailyTime;
    document.getElementById('notifyTitle').value = settings.title;
    document.getElementById('notifyBody').value = settings.body;
  } else if (Notification.permission === 'denied') {
    statusEl.textContent = '❌ 被拒绝';
    statusEl.style.background = '#ffebee';
    statusEl.style.color = '#c62828';
    permArea.innerHTML = '<p style="color:#c62828;font-size:12px;">通知被拒绝了，请在系统设置里重新允许</p>';
  } else {
    statusEl.textContent = '未开启';
    statusEl.style.background = '#eee';
    statusEl.style.color = '#666';
    permArea.style.display = 'block';
    configArea.style.display = 'none';
  }
}

/**
 * 保存提醒设置
 */
function saveNotifySettings(overrides = {}) {
  const current = getNotifySettings();
  const newSettings = { ...current, ...overrides };
  
  // 从表单读取最新值（如果没有 overrides）
  if (overrides.enabled === undefined) {
    const time = document.getElementById('notifyTime');
    const title = document.getElementById('notifyTitle');
    const body = document.getElementById('notifyBody');
    if (time) newSettings.dailyTime = time.value || '20:00';
    if (title) newSettings.title = title.value || DEFAULT_SETTINGS.title;
    if (body) newSettings.body = body.value || DEFAULT_SETTINGS.body;
  }
  
  localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(newSettings));
  updateNotifyUI(newSettings);
  
  if (newSettings.enabled) {
    scheduleDailyNotify();
    showToast('💾 设置已保存');
  }
}

/**
 * 获取当前设置
 */
function getNotifySettings() {
  try {
    const raw = localStorage.getItem(NOTIFY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * 安排每天定时通知
 */
function scheduleDailyNotify() {
  // 清掉之前的定时器
  if (dailyTimer) {
    clearTimeout(dailyTimer);
    dailyTimer = null;
  }
  
  const settings = getNotifySettings();
  if (!settings.enabled || Notification.permission !== 'granted') return;
  
  // 计算下一次触发时间
  const [h, m] = settings.dailyTime.split(':').map(Number);
  const now = new Date();
  const next = new Date();
  next.setHours(h, m, 0, 0);
  
  // 如果今天的时间过了，就明天
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  
  const delay = next.getTime() - now.getTime();
  
  console.log(`[Notify] 下次提醒: ${next.toLocaleString()}, 延迟: ${delay/1000}秒`);
  
  dailyTimer = setTimeout(() => {
    sendNotification();
    // 安排下一次（明天）
    scheduleDailyNotify();
  }, delay);
}

/**
 * 发送通知（调用 Service Worker）
 */
async function sendNotification() {
  const settings = getNotifySettings();
  
  // 防止同一天重复触发
  const today = new Date().toDateString();
  if (settings.lastTriggerDate === today) return;
  
  try {
    // 优先用 Service Worker 发送通知（iOS 更稳定）
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration.showNotification) {
        await registration.showNotification(settings.title, {
          body: settings.body,
          icon: 'apple-touch-icon.png',
          badge: 'apple-touch-icon.png',
          vibrate: [200, 100, 200],
          data: { url: window.location.href }
        });
      }
    } else if ('Notification' in window && Notification.permission === 'granted') {
      // 降级方案
      new Notification(settings.title, { body: settings.body });
    }
    
    // 记录今天已触发
    settings.lastTriggerDate = today;
    localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(settings));
    
  } catch (err) {
    console.warn('[Notify] 发送失败:', err);
  }
}

/**
 * 测试通知
 */
async function testNotify() {
  const settings = getNotifySettings();
  const time = document.getElementById('notifyTime');
  const title = document.getElementById('notifyTitle');
  const body = document.getElementById('notifyBody');
  
  const testSettings = {
    ...settings,
    dailyTime: time ? time.value : settings.dailyTime,
    title: title ? title.value : settings.title,
    body: body ? body.value : settings.body
  };
  
  // 临时用 test 设置
  localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(testSettings));
  
  if (Notification.permission === 'granted') {
    await sendNotification();
    showToast('🔔 测试通知已发送！');
  } else {
    alert('还没有通知权限哦，请先开启');
  }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
  initNotifyModule();
});

// 每次切到设置 tab 时刷新状态
// （通过全局 hook，在 switchTab 被调用时执行）
const _origSwitchTab = window.switchTab;
window.switchTab = function(tabName) {
  if (_origSwitchTab) _origSwitchTab(tabName);
  if (tabName === 'settings') {
    updateNotifyUI(getNotifySettings());
  }
};

/**
 * 成长手账 - 消息推送提醒 v2
 * 
 * 关键原理：
 *   iOS PWA 无法在锁屏/后台主动推送（Apple 硬性限制）
 *   但有两个机会点：
 *   1. App 在前台时 → setInterval 每秒检查，准点触发
 *   2. App 每次打开时 → 检查"今天的提醒时间是否已过"，补一条
 * 
 * 这样既能准点（前台时），又不遗漏（补提醒）
 */

const NOTIFY_SETTINGS_KEY = 'growth-journal-notify-settings';

const DEFAULT_SETTINGS = {
  enabled: false,
  dailyTime: '20:00',
  title: '🌸 该写日记啦～',
  body: '今天发生了什么有趣的事？记录下来吧！',
  lastTriggerDate: null
};

// 每秒检查一次的定时器
let checkInterval = null;

/**
 * 启动每秒检查（App 在前台时有效）
 */
function startIntervalCheck() {
  if (checkInterval) return;
  checkInterval = setInterval(() => {
    trySendDailyNotify();
  }, 1000); // 每秒检查
}

function stopIntervalCheck() {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
  }
}

/**
 * 尝试发送每日提醒（核心逻辑）
 */
function trySendDailyNotify() {
  const settings = getNotifySettings();
  if (!settings.enabled) return;
  if (Notification.permission !== 'granted') return;
  
  const now = new Date();
  const todayStr = now.toDateString();
  
  // 今天已经发过了？跳过
  if (settings.lastTriggerDate === todayStr) return;
  
  // 解析设定的时间
  const [h, m] = settings.dailyTime.split(':').map(Number);
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  
  // 当前时间 >= 设定时间（允许1分钟误差）
  if (now.getTime() >= target.getTime() && 
      now.getTime() - target.getTime() < 24 * 60 * 60 * 1000) {
    
    console.log(`[Notify] 到点了！触发提醒，目标时间 ${settings.dailyTime}`);
    sendNotification().then(() => {
      // 标记今天已触发
      settings.lastTriggerDate = todayStr;
      localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(settings));
    });
  }
}

/**
 * 发送通知
 */
async function sendNotification() {
  const settings = getNotifySettings();
  
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      const reg = await navigator.serviceWorker.ready;
      if (reg.showNotification) {
        await reg.showNotification(settings.title, {
          body: settings.body,
          icon: 'apple-touch-icon.png',
          badge: 'apple-touch-icon.png',
          tag: 'daily-reminder-' + new Date().toDateString(), // tag 防止堆在一起
          data: { url: window.location.origin + '/growth-journal/' }
        });
        console.log('[Notify] SW 通知发送成功');
      } else {
        await new Promise((resolve) => setTimeout(resolve, 0));
        new Notification(settings.title, { body: settings.body });
        console.log('[Notify] 降级 Notification 发送成功');
      }
    } else if ('Notification' in window) {
      new Notification(settings.title, { body: settings.body });
      console.log('[Notify] 直接 Notification 发送成功');
    }
  } catch (err) {
    console.warn('[Notify] 发送失败:', err);
  }
}

/**
 * 请求通知权限
 */
async function requestNotifyPermission() {
  if (!('Notification' in window)) {
    alert('❌ 你的手机浏览器不支持通知功能');
    return;
  }
  
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const isStandalone = window.navigator.standalone === true ||
                      window.matchMedia('(display-mode: standalone)').matches;
  
  if (isIOS && !isStandalone) {
    alert('⚠️ iOS 特殊要求：\n\n必须把应用添加到主屏幕后，从桌面图标打开，才能使用通知功能。\n\n请先：\n① Safari 打开应用\n② 分享按钮 → 添加到主屏幕\n③ 从桌面点开 🌸成长手账\n④ 回到设置页再来开启');
    return;
  }
  
  // iOS 16.4+ 才支持 PWA 通知
  if (isIOS) {
    const major = parseInt(navigator.userAgent.match(/OS (\d+)/)?.[1] || '0');
    if (major < 16) {
      alert('❌ 通知需要 iOS 16.4 或更高版本，请升级系统');
      return;
    }
  }
  
  const permission = await Notification.requestPermission();
  
  if (permission === 'granted') {
    saveNotifySettings({ enabled: true });
    startIntervalCheck();
    showToast('✅ 通知已开启！');
  } else if (permission === 'denied') {
    alert('❌ 通知被拒绝。请去 iPhone 设置 → 找到 🌸成长手账 → 打开通知。');
  } else {
    alert('⚠️ 通知权限未确定，请允许通知以便使用提醒功能');
  }
  
  updateNotifyUI(getNotifySettings());
}

/**
 * 保存设置（从表单读取）
 */
function saveNotifySettings(overrides = {}) {
  const current = getNotifySettings();
  const newSettings = { ...current, ...overrides };
  
  // 如果没有强制覆盖，从表单读取当前值
  const time = document.getElementById('notifyTime');
  const title = document.getElementById('notifyTitle');
  const body = document.getElementById('notifyBody');
  
  if (time) newSettings.dailyTime = time.value || newSettings.dailyTime;
  if (title) newSettings.title = title.value || newSettings.title;
  if (body) newSettings.body = body.value || newSettings.body;
  
  localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(newSettings));
  updateNotifyUI(newSettings);
  
  if (newSettings.enabled && Notification.permission === 'granted') {
    startIntervalCheck();
    // 立刻检查一次（用户可能把时间改成刚刚过去的时间）
    trySendDailyNotify();
  }
  
  showToast('💾 设置已保存');
}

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
 * 更新设置页 UI
 */
function updateNotifyUI(settings) {
  const statusEl = document.getElementById('notifyStatus');
  const permArea = document.getElementById('notifyPermissionArea');
  const configArea = document.getElementById('notifyConfigArea');
  
  if (!statusEl) return;
  
  const perm = Notification.permission;
  
  if (perm === 'granted') {
    statusEl.textContent = '✅ 已开启';
    statusEl.style.background = '#e8f5e9';
    statusEl.style.color = '#2e7d32';
    permArea.style.display = 'none';
    configArea.style.display = 'block';
    
    // 回填
    const t = document.getElementById('notifyTime');
    const title = document.getElementById('notifyTitle');
    const body = document.getElementById('notifyBody');
    if (t) t.value = settings.dailyTime;
    if (title) title.value = settings.title;
    if (body) body.value = settings.body;
    
  } else if (perm === 'denied') {
    statusEl.textContent = '❌ 被拒绝';
    statusEl.style.background = '#ffebee';
    statusEl.style.color = '#c62828';
    permArea.innerHTML = '<p style="color:#c62828;font-size:12px;">通知被拒绝了，请在 iPhone 设置 → 通知 里重新允许</p>';
    
  } else {
    statusEl.textContent = '未开启';
    statusEl.style.background = '#eee';
    statusEl.style.color = '#666';
    permArea.style.display = 'block';
    configArea.style.display = 'none';
  }
}

/**
 * 测试通知（忽略 dailyTime 限制，立即发一条）
 */
async function testNotify() {
  if (Notification.permission !== 'granted') {
    alert('⚠️ 还没开启通知权限哦');
    return;
  }
  
  // 临时强制发送，不管 lastTriggerDate
  const settings = getNotifySettings();
  const origDate = settings.lastTriggerDate;
  settings.lastTriggerDate = null;
  
  await sendNotification();
  
  // 恢复（不影响正常逻辑）
  localStorage.setItem(NOTIFY_SETTINGS_KEY, 
    JSON.stringify({ ...getNotifySettings(), lastTriggerDate: origDate }));
  
  showToast('🔔 测试通知已发出！');
}

/**
 * 初始化（App 启动时）
 */
function initNotifyModule() {
  const settings = getNotifySettings();
  updateNotifyUI(settings);
  
  if (settings.enabled && Notification.permission === 'granted') {
    startIntervalCheck();
    // App 刚打开 → 检查今天是不是过点了需要补
    trySendDailyNotify();
  }
}

// DOM 加载完初始化
document.addEventListener('DOMContentLoaded', initNotifyModule);

// 页面可见性变化（用户从后台切回）
document.addEventListener('visibilitychange', function() {
  if (!document.hidden) {
    // 回到前台 → 立刻检查有没有漏掉的
    trySendDailyNotify();
  } else {
    // 切到后台 → 停掉定时器（省电量）
    stopIntervalCheck();
  }
});

// 切到设置 tab 时刷新 UI
const _origSwitchTab = window.switchTab;
window.switchTab = function(tabName) {
  if (_origSwitchTab) _origSwitchTab(tabName);
  if (tabName === 'settings') {
    updateNotifyUI(getNotifySettings());
  }
};

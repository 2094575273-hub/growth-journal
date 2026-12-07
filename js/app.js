/**
 * 成长手账 - 主应用逻辑
 */

// ========== Tab 切换 ==========
function switchTab(tabName) {
  // 更新底部导航激活状态
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.tab === tabName);
  });
  
  // 更新内容区域
  document.querySelectorAll('.tab-content').forEach(section => {
    section.classList.toggle('active', section.dataset.tab === tabName);
  });
  
  // 刷新对应标签内容
  refreshTabContent(tabName);
}

function refreshTabContent(tabName) {
  switch (tabName) {
    case 'home':
      renderHome();
      break;
    case 'diary':
      renderDiaryList();
      break;
    case 'habits':
      renderHabits();
      break;
    case 'growth':
      renderGrowth();
      break;
  }
}

// ========== 首页渲染 ==========
function renderHome() {
  // 更新日期
  document.getElementById('todayDate').textContent = Storage.formatDate(Storage.today());
  
  // 更新问候语
  updateGreeting();
  
  // 更新统计数据
  const diaries = Storage.get(Storage.KEYS.DIARIES, []);
  const habits = Storage.get(Storage.KEYS.HABITS, []);
  const habitRecords = Storage.get(Storage.KEYS.HABIT_RECORDS, {});
  
  document.getElementById('diaryCount').textContent = diaries.length;
  
  const today = Storage.today();
  let todayDone = 0;
  habits.forEach(h => {
    const records = habitRecords[h.id] || [];
    if (records.includes(today)) todayDone++;
  });
  document.getElementById('todayHabitCount').textContent = `${todayDone}/${habits.length}`;
  
  const growth = Storage.get(Storage.KEYS.GROWTH, []);
  document.getElementById('growthCount').textContent = growth.length;
  
  document.getElementById('streakDays').textContent = Storage.calculateGlobalStreak();
  
  // 渲染习惯预览
  renderHabitPreview();
  
  // 渲染日记预览
  renderDiaryPreview();
}

function updateGreeting() {
  const hour = new Date().getHours();
  let greeting = '';
  
  if (hour < 6) greeting = '夜深了，注意休息哦~';
  else if (hour < 9) greeting = '早上好，新的一天开始了！';
  else if (hour < 12) greeting = '上午好，活力满满！';
  else if (hour < 14) greeting = '中午好，记得吃午饭~';
  else if (hour < 18) greeting = '下午好，继续加油！';
  else if (hour < 22) greeting = '晚上好，今天辛苦了！';
  else greeting = '夜深了，早点休息吧~';
  
  document.getElementById('greetingText').textContent = greeting;
}

function renderHabitPreview() {
  const container = document.getElementById('habitPreview');
  const habits = Storage.get(Storage.KEYS.HABITS, []);
  const habitRecords = Storage.get(Storage.KEYS.HABIT_RECORDS, {});
  const today = Storage.today();
  
  if (habits.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-emoji">🎯</div><p>还没有习惯，去添加一个吧~</p></div>';
    return;
  }
  
  // 显示前4个习惯
  const previewHabits = habits.slice(0, 4);
  container.innerHTML = previewHabits.map(habit => {
    const records = habitRecords[habit.id] || [];
    const done = records.includes(today);
    return `
      <div class="habit-preview-item">
        <div class="habit-check ${done ? 'done' : ''}" onclick="toggleHabitFromPreview('${habit.id}')">
          ${done ? '✓' : ''}
        </div>
        <span class="habit-preview-name">${habit.icon} ${habit.name}</span>
      </div>
    `;
  }).join('');
}

function toggleHabitFromPreview(habitId) {
  Habits.toggleCheck(habitId);
  renderHabitPreview();
  renderHome();
}

function renderDiaryPreview() {
  const container = document.getElementById('diaryPreview');
  const diaries = Storage.get(Storage.KEYS.DIARIES, []);
  
  if (diaries.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-emoji">📝</div><p>还没有日记，写第一篇吧~</p></div>';
    return;
  }
  
  // 按日期倒序，显示最近3篇
  const sorted = [...diaries].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  
  container.innerHTML = sorted.map(diary => `
    <div class="diary-preview-item" onclick="Diary.editDiary('${diary.id}')">
      <div class="diary-preview-date">${Storage.formatDate(diary.date)} ${diary.mood || ''}</div>
      <div class="diary-preview-text">${escapeHtml(diary.content)}</div>
    </div>
  `).join('');
}

// ========== 工具函数 ==========
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML.replace(/\n/g, '<br>');
}

function showToast(message, duration = 2000) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

function openModal(html) {
  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  content.innerHTML = html;
  overlay.classList.add('show');
}

function closeModal(event) {
  if (event && event.target !== event.currentTarget) return;
  document.getElementById('modalOverlay').classList.remove('show');
}

// ========== 设置功能 ==========
function exportData() {
  const json = Storage.exportAll();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `成长手账_备份_${Storage.today()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('导出成功！');
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    if (Storage.importAll(e.target.result)) {
      showToast('导入成功！');
      renderHome();
    } else {
      showToast('导入失败，文件格式错误');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function showAbout() {
  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">关于成长手账</h2>
      <button class="modal-close" onclick="closeModal()">&times;</button>
    </div>
    <div style="text-align: center; padding: 20px 0;">
      <div style="font-size: 3rem; margin-bottom: 12px;">🌸</div>
      <h3 style="margin-bottom: 8px;">成长手账</h3>
      <p style="color: #888; font-size: 0.9rem; margin-bottom: 20px;">记录每一天的美好</p>
      <div style="text-align: left; color: #666; font-size: 0.85rem; line-height: 1.8;">
        <p>📝 <strong>日记：</strong>每日记录心情和想法</p>
        <p>✅ <strong>习惯打卡：</strong>养成好习惯</p>
        <p>🌱 <strong>成长记录：</strong>记录重要时刻</p>
        <p>📱 <strong>PWA应用：</strong>添加到主屏幕像App一样使用</p>
      </div>
      <p style="margin-top: 20px; color: #aaa; font-size: 0.75rem;">数据存储在本地浏览器中</p>
    </div>
  `);
}

function clearAllData() {
  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">确认清除</h2>
      <button class="modal-close" onclick="closeModal()">&times;</button>
    </div>
    <p style="color: #666; margin-bottom: 20px;">确定要清除所有数据吗？此操作不可恢复！</p>
    <div class="modal-footer">
      <button class="btn-secondary" onclick="closeModal()">取消</button>
      <button class="btn-save" style="background: linear-gradient(135deg, #FF6B6B, #FF8E8E);" onclick="confirmClearAll()">确认清除</button>
    </div>
  `);
}

function confirmClearAll() {
  Storage.clearAll();
  Storage.initSampleData();
  closeModal();
  showToast('已清除所有数据');
  renderHome();
}

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', function() {
  // 初始化示例数据
  Storage.initSampleData();
  
  // 渲染首页
  renderHome();
  
  // 显示欢迎提示
  setTimeout(() => {
    if (Storage.get(Storage.KEYS.SETTINGS, {}).firstLaunch !== false) {
      console.log('成长手账已就绪！');
      Storage.set(Storage.KEYS.SETTINGS, { firstLaunch: false });
    }
  }, 500);
});

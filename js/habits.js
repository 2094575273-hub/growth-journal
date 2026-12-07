/**
 * 成长手账 - 习惯打卡功能
 */

const Habits = {
  // 常用图标
  ICONS: ['⏰', '📚', '🏃', '💧', '🧘', '😴', '🥗', '💪', '🎯', '✍️', '🎨', '🎵', '💻', '🚶', '🧹', '💊', '🌱', '☀️', '🌙', '🍎'],
  
  // 颜色选项
  COLORS: ['#FF6B9D', '#FFB347', '#87CEEB', '#98D8C8', '#B19CD9', '#FFD700', '#FF8C94', '#77DD77'],
  
  // 打开习惯编辑器
  openEditor(existingHabit = null) {
    const isEdit = !!existingHabit;
    
    const iconsHtml = this.ICONS.map(icon => 
      `<span class="emoji-option ${existingHabit && existingHabit.icon === icon ? 'selected' : ''}" onclick="Habits.selectIcon(this, '${icon}')">${icon}</span>`
    ).join('');
    
    const colorsHtml = this.COLORS.map(color => 
      `<span class="emoji-option ${existingHabit && existingHabit.color === color ? 'selected' : ''}" style="background: ${color}33; border-color: ${existingHabit && existingHabit.color === color ? color : 'transparent'};" onclick="Habits.selectColor(this, '${color}')" data-color="${color}"></span>`
    ).join('');
    
    const html = `
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? '编辑习惯' : '新增习惯'}</h2>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      
      <div class="form-group">
        <label class="form-label">习惯名称</label>
        <input type="text" class="form-input" id="habitName" placeholder="例如：早起、运动、阅读" value="${existingHabit ? existingHabit.name : ''}" maxlength="20">
      </div>
      
      <div class="form-group">
        <label class="form-label">选择图标</label>
        <div class="emoji-selector" id="iconSelector">
          ${iconsHtml}
        </div>
      </div>
      
      <div class="form-group">
        <label class="form-label">选择颜色</label>
        <div class="emoji-selector" id="colorSelector">
          ${colorsHtml}
        </div>
      </div>
      
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">取消</button>
        <button class="btn-save" onclick="Habits.saveHabit(${isEdit ? `'${existingHabit.id}'` : 'null'})">保存</button>
      </div>
    `;
    
    openModal(html);
  },
  
  // 快速打开（app.js中引用）
  openHabitEditor() {
    Habits.openEditor();
  },
  
  // 选择图标
  selectIcon(element, icon) {
    document.querySelectorAll('#iconSelector .emoji-option').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    document.getElementById('iconSelector').dataset.selectedIcon = icon;
  },
  
  // 选择颜色
  selectColor(element, color) {
    document.querySelectorAll('#colorSelector .emoji-option').forEach(el => {
      el.classList.remove('selected');
      el.style.borderColor = 'transparent';
    });
    element.classList.add('selected');
    element.style.borderColor = color;
    document.getElementById('colorSelector').dataset.selectedColor = color;
  },
  
  // 保存习惯
  saveHabit(habitId) {
    const name = document.getElementById('habitName').value.trim();
    const icon = document.getElementById('iconSelector').dataset.selectedIcon || '🎯';
    const color = document.getElementById('colorSelector').dataset.selectedColor || '#FF6B9D';
    
    if (!name) {
      showToast('请输入习惯名称');
      return;
    }
    
    const habits = Storage.get(Storage.KEYS.HABITS, []);
    
    if (habitId) {
      const index = habits.findIndex(h => h.id === habitId);
      if (index !== -1) {
        habits[index].name = name;
        habits[index].icon = icon;
        habits[index].color = color;
      }
      showToast('习惯已更新');
    } else {
      const newHabit = {
        id: Storage.generateId(),
        name,
        icon,
        color,
        createdAt: Date.now()
      };
      habits.push(newHabit);
      showToast('习惯已添加');
    }
    
    Storage.set(Storage.KEYS.HABITS, habits);
    closeModal();
    refreshTabContent('habits');
    renderHome();
  },
  
  // 编辑习惯
  editHabit(habitId) {
    const habits = Storage.get(Storage.KEYS.HABITS, []);
    const habit = habits.find(h => h.id === habitId);
    if (habit) {
      this.openEditor(habit);
    }
  },
  
  // 删除习惯
  deleteHabit(habitId) {
    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">删除习惯</h2>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      <p style="color: #666; margin-bottom: 20px;">确定要删除这个习惯吗？相关打卡记录也会一并删除。</p>
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">取消</button>
        <button class="btn-save" style="background: linear-gradient(135deg, #FF6B6B, #FF8E8E);" onclick="Habits.confirmDelete('${habitId}')">删除</button>
      </div>
    `);
  },
  
  confirmDelete(habitId) {
    let habits = Storage.get(Storage.KEYS.HABITS, []);
    habits = habits.filter(h => h.id !== habitId);
    Storage.set(Storage.KEYS.HABITS, habits);
    
    // 同时删除相关打卡记录
    const records = Storage.get(Storage.KEYS.HABIT_RECORDS, {});
    delete records[habitId];
    Storage.set(Storage.KEYS.HABIT_RECORDS, records);
    
    closeModal();
    showToast('已删除');
    renderHabits();
    renderHome();
  },
  
  // 打卡/取消打卡
  toggleCheck(habitId) {
    const today = Storage.today();
    const records = Storage.get(Storage.KEYS.HABIT_RECORDS, {});
    
    if (!records[habitId]) records[habitId] = [];
    
    const index = records[habitId].indexOf(today);
    if (index === -1) {
      records[habitId].push(today);
      showToast('🎉 打卡成功！');
    } else {
      records[habitId].splice(index, 1);
      showToast('已取消打卡');
    }
    
    Storage.set(Storage.KEYS.HABIT_RECORDS, records);
    renderHabits();
    renderHome();
  },
  
  // 检查某天是否打卡
  isChecked(habitId, date) {
    const records = Storage.get(Storage.KEYS.HABIT_RECORDS, {});
    return (records[habitId] || []).includes(date);
  }
};

// ========== 习惯列表渲染 ==========
function renderHabits() {
  renderWeekView();
  renderHabitList();
}

function renderWeekView() {
  const container = document.getElementById('weekView');
  const today = new Date();
  const todayStr = Storage.today();
  
  let html = '';
  for (let i = 3; i >= -3; i--) {
    const date = new Date(today.getTime() - i * 86400000);
    const dateStr = Storage.formatDate(date.toISOString().split('T')[0], 'iso');
    const dayName = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
    const dayNum = date.getDate();
    const isToday = dateStr === todayStr;
    
    html += `
      <div class="week-day ${isToday ? 'today' : ''}" data-date="${dateStr}">
        <span class="week-day-name">${dayName}</span>
        <span class="week-day-date">${dayNum}</span>
      </div>
    `;
  }
  
  container.innerHTML = html;
}

function renderHabitList() {
  const container = document.getElementById('habitList');
  const habits = Storage.get(Storage.KEYS.HABITS, []);
  const records = Storage.get(Storage.KEYS.HABIT_RECORDS, {});
  const today = Storage.today();
  
  if (habits.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-emoji">🎯</div><p>还没有习惯，点击上方添加吧~</p></div>';
    return;
  }
  
  const sorted = [...habits].sort((a, b) => {
    // 按完成状态排序，未完成的在上面
    const aDone = (records[a.id] || []).includes(today);
    const bDone = (records[b.id] || []).includes(today);
    if (aDone !== bDone) return aDone ? 1 : -1;
    return a.createdAt - b.createdAt;
  });
  
  container.innerHTML = sorted.map(habit => {
    const habitRecords = records[habit.id] || [];
    const doneToday = habitRecords.includes(today);
    const streak = Storage.calculateStreak(habit.id);
    
    return `
      <div class="habit-item">
        <div class="habit-icon" style="background: ${habit.color}22;">${habit.icon}</div>
        <div class="habit-info" onclick="Habits.editHabit('${habit.id}')">
          <div class="habit-name">${habit.name}</div>
          <div class="habit-streak">🔥 连续 ${streak} 天 · 共 ${habitRecords.length} 次</div>
        </div>
        <button class="habit-check-btn ${doneToday ? 'checked' : ''}" 
                onclick="Habits.toggleCheck('${habit.id}')"
                title="${doneToday ? '已打卡' : '点击打卡'}">
          ${doneToday ? '✓' : ''}
        </button>
        <button class="habit-delete" onclick="Habits.deleteHabit('${habit.id}')">×</button>
      </div>
    `;
  }).join('');
}

// 全局引用
const openHabitEditor = Habits.openHabitEditor.bind(Habits);

/**
 * 成长手账 - 数据存储管理
 * 使用 localStorage 持久化所有数据
 */

const Storage = {
  // 存储键名
  KEYS: {
    DIARIES: 'gj_diaries',
    HABITS: 'gj_habits',
    HABIT_RECORDS: 'gj_habit_records',
    GROWTH: 'gj_growth',
    SETTINGS: 'gj_settings'
  },
  
  /**
   * 获取数据
   */
  get(key, defaultValue = []) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : defaultValue;
    } catch (e) {
      console.error('Storage get error:', e);
      return defaultValue;
    }
  },
  
  /**
   * 保存数据
   */
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage set error:', e);
      return false;
    }
  },
  
  /**
   * 生成唯一ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  },
  
  /**
   * 获取今天的日期字符串 YYYY-MM-DD
   */
  today() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },
  
  /**
   * 获取格式化日期
   */
  formatDate(dateStr, format = 'full') {
    const date = new Date(dateStr);
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    
    if (format === 'full') return `${y}年${m}月${d}日`;
    if (format === 'short') return `${m}/${d}`;
    if (format === 'iso') return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    return `${m}月${d}日`;
  },
  
  /**
   * 计算连续打卡天数
   */
  calculateStreak(habitId) {
    const records = this.get(this.KEYS.HABIT_RECORDS, {});
    const habitRecords = records[habitId] || [];
    
    if (habitRecords.length === 0) return 0;
    
    // 按日期排序
    const sorted = [...habitRecords].sort((a, b) => new Date(b) - new Date(a));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let streak = 0;
    let checkDate = new Date(today);
    
    // 检查今天或昨天是否有打卡
    const todayStr = this.today();
    const yesterdayStr = this.formatDate(new Date(today.getTime() - 86400000).toISOString().split('T')[0], 'iso');
    
    if (!habitRecords.includes(todayStr) && !habitRecords.includes(yesterdayStr)) {
      return 0;
    }
    
    // 从最后一天开始往前数
    if (habitRecords.includes(todayStr)) {
      streak = 1;
      checkDate = new Date(today.getTime() - 86400000);
    } else {
      streak = 1;
      checkDate = new Date(today.getTime() - 86400000 * 2);
    }
    
    while (true) {
      const dateStr = this.formatDate(checkDate.toISOString().split('T')[0], 'iso');
      if (habitRecords.includes(dateStr)) {
        streak++;
        checkDate = new Date(checkDate.getTime() - 86400000);
      } else {
        break;
      }
    }
    
    return streak;
  },
  
  /**
   * 计算全局连续天数（有任意打卡/日记记录）
   */
  calculateGlobalStreak() {
    const diaries = this.get(this.KEYS.DIARIES, []);
    const records = this.get(this.KEYS.HABIT_RECORDS, {});
    const growth = this.get(this.KEYS.GROWTH, []);
    
    const allDates = new Set();
    
    // 添加日记日期
    diaries.forEach(d => {
      if (d.date) allDates.add(d.date);
    });
    
    // 添加习惯打卡日期
    Object.values(records).forEach(arr => {
      arr.forEach(date => allDates.add(date));
    });
    
    // 添加成长记录日期
    growth.forEach(g => {
      if (g.date) allDates.add(g.date);
    });
    
    if (allDates.size === 0) return 0;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = this.today();
    const yesterdayStr = this.formatDate(new Date(today.getTime() - 86400000).toISOString().split('T')[0], 'iso');
    
    if (!allDates.has(todayStr) && !allDates.has(yesterdayStr)) {
      return 0;
    }
    
    let streak = 0;
    let checkDate;
    
    if (allDates.has(todayStr)) {
      streak = 1;
      checkDate = new Date(today.getTime() - 86400000);
    } else {
      streak = 1;
      checkDate = new Date(today.getTime() - 86400000 * 2);
    }
    
    while (true) {
      const dateStr = this.formatDate(checkDate.toISOString().split('T')[0], 'iso');
      if (allDates.has(dateStr)) {
        streak++;
        checkDate = new Date(checkDate.getTime() - 86400000);
      } else {
        break;
      }
    }
    
    return streak;
  },
  
  /**
   * 导出所有数据
   */
  exportAll() {
    const data = {
      version: 1,
      exportDate: new Date().toISOString(),
      diaries: this.get(this.KEYS.DIARIES, []),
      habits: this.get(this.KEYS.HABITS, []),
      habitRecords: this.get(this.KEYS.HABIT_RECORDS, {}),
      growth: this.get(this.KEYS.GROWTH, []),
      settings: this.get(this.KEYS.SETTINGS, {})
    };
    return JSON.stringify(data, null, 2);
  },
  
  /**
   * 导入数据
   */
  importAll(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      
      if (data.diaries) this.set(this.KEYS.DIARIES, data.diaries);
      if (data.habits) this.set(this.KEYS.HABITS, data.habits);
      if (data.habitRecords) this.set(this.KEYS.HABIT_RECORDS, data.habitRecords);
      if (data.growth) this.set(this.KEYS.GROWTH, data.growth);
      if (data.settings) this.set(this.KEYS.SETTINGS, data.settings);
      
      return true;
    } catch (e) {
      console.error('Import error:', e);
      return false;
    }
  },
  
  /**
   * 清除所有数据
   */
  clearAll() {
    Object.values(this.KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
  },
  
  /**
   * 初始化示例数据（首次使用）
   */
  initSampleData() {
    const diaries = this.get(this.KEYS.DIARIES, []);
    if (diaries.length === 0) {
      // 示例日记
      const sampleDiary = {
        id: this.generateId(),
        content: '今天开始使用成长手账啦！🌟\n\n希望能坚持记录每一天的美好瞬间，让生活更加充实～',
        mood: '😊',
        date: this.today(),
        createdAt: Date.now()
      };
      this.set(this.KEYS.DIARIES, [sampleDiary]);
    }
    
    const habits = this.get(this.KEYS.HABITS, []);
    if (habits.length === 0) {
      // 示例习惯
      const sampleHabits = [
        { id: this.generateId(), name: '早起', icon: '⏰', color: '#FFB347', createdAt: Date.now() },
        { id: this.generateId(), name: '阅读30分钟', icon: '📚', color: '#87CEEB', createdAt: Date.now() },
        { id: this.generateId(), name: '运动', icon: '🏃', color: '#98D8C8', createdAt: Date.now() },
        { id: this.generateId(), name: '喝8杯水', icon: '💧', color: '#87CEEB', createdAt: Date.now() }
      ];
      this.set(this.KEYS.HABITS, sampleHabits);
    }
  }
};

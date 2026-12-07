/**
 * 成长手账 - 日记功能
 */

const Diary = {
  // 可用的心情表情
  MOODS: ['😊', '😃', '😍', '🤔', '😢', '😤', '😴', '🥰', '😎', '🌈'],
  
  // 打开日记编辑器
  openEditor(existingDiary = null) {
    const isEdit = !!existingDiary;
    const moodsHtml = this.MOODS.map(m => 
      `<span class="mood-option ${existingDiary && existingDiary.mood === m ? 'selected' : ''}" onclick="Diary.selectMood(this, '${m}')">${m}</span>`
    ).join('');
    
    const today = Storage.today();
    const diaryDate = existingDiary ? existingDiary.date : today;
    
    const html = `
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? '编辑日记' : '写新日记'}</h2>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      
      <div class="form-group">
        <label class="form-label">日期</label>
        <input type="date" class="form-input" id="diaryDate" value="${diaryDate}" max="${today}">
      </div>
      
      <div class="form-group">
        <label class="form-label">今天的心情</label>
        <div class="mood-selector" id="moodSelector">
          ${moodsHtml}
        </div>
      </div>
      
      <div class="form-group">
        <label class="form-label">日记内容</label>
        <textarea class="form-textarea" id="diaryContent" placeholder="今天发生了什么有趣的事呢？">${existingDiary ? escapeHtml(existingDiary.content) : ''}</textarea>
      </div>
      
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">取消</button>
        <button class="btn-save" onclick="Diary.saveDiary(${isEdit ? `'${existingDiary.id}'` : 'null'})">保存</button>
      </div>
    `;
    
    openModal(html);
  },
  
  // 快速打开（app.js中引用）
  openDiaryEditor() {
    Diary.openEditor();
  },
  
  // 选择心情
  selectMood(element, mood) {
    document.querySelectorAll('.mood-option').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    // 临时存储选中的心情
    document.getElementById('moodSelector').dataset.selectedMood = mood;
  },
  
  // 保存日记
  saveDiary(diaryId) {
    const content = document.getElementById('diaryContent').value.trim();
    const date = document.getElementById('diaryDate').value;
    const mood = document.getElementById('moodSelector').dataset.selectedMood || '';
    
    if (!content) {
      showToast('请输入日记内容');
      return;
    }
    
    const diaries = Storage.get(Storage.KEYS.DIARIES, []);
    
    if (diaryId) {
      // 编辑模式
      const index = diaries.findIndex(d => d.id === diaryId);
      if (index !== -1) {
        diaries[index].content = content;
        diaries[index].date = date;
        diaries[index].mood = mood;
        diaries[index].updatedAt = Date.now();
      }
      showToast('日记已更新');
    } else {
      // 新建模式
      const newDiary = {
        id: Storage.generateId(),
        content,
        mood,
        date,
        createdAt: Date.now()
      };
      diaries.push(newDiary);
      showToast('日记已保存');
    }
    
    Storage.set(Storage.KEYS.DIARIES, diaries);
    closeModal();
    refreshTabContent('diary');
    renderHome();
  },
  
  // 编辑日记（从首页预览或列表点击）
  editDiary(diaryId) {
    const diaries = Storage.get(Storage.KEYS.DIARIES, []);
    const diary = diaries.find(d => d.id === diaryId);
    if (diary) {
      this.openEditor(diary);
    }
  },
  
  // 删除日记
  deleteDiary(diaryId) {
    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">删除日记</h2>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      <p style="color: #666; margin-bottom: 20px;">确定要删除这篇日记吗？</p>
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">取消</button>
        <button class="btn-save" style="background: linear-gradient(135deg, #FF6B6B, #FF8E8E);" onclick="Diary.confirmDelete('${diaryId}')">删除</button>
      </div>
    `);
  },
  
  confirmDelete(diaryId) {
    let diaries = Storage.get(Storage.KEYS.DIARIES, []);
    diaries = diaries.filter(d => d.id !== diaryId);
    Storage.set(Storage.KEYS.DIARIES, diaries);
    closeModal();
    showToast('已删除');
    renderDiaryList();
    renderHome();
  }
};

// ========== 日记列表渲染 ==========
function renderDiaryList() {
  const container = document.getElementById('diaryList');
  const diaries = Storage.get(Storage.KEYS.DIARIES, []);
  
  if (diaries.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-emoji">📝</div><p>还没有日记，写第一篇吧~</p></div>';
    return;
  }
  
  // 按日期倒序排序
  const sorted = [...diaries].sort((a, b) => {
    const dateCompare = new Date(b.date) - new Date(a.date);
    if (dateCompare !== 0) return dateCompare;
    return b.createdAt - a.createdAt;
  });
  
  // 按日期分组
  const grouped = {};
  sorted.forEach(diary => {
    if (!grouped[diary.date]) grouped[diary.date] = [];
    grouped[diary.date].push(diary);
  });
  
  let html = '';
  Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a)).forEach(date => {
    html += `
      <div style="margin: 16px 0 8px; font-size: 0.8rem; color: #aaa;">
        ${Storage.formatDate(date)}
      </div>
    `;
    
    grouped[date].forEach(diary => {
      html += `
        <div class="diary-item">
          <div class="diary-item-header">
            <span class="diary-date">${diary.date}</span>
            <span class="diary-mood">${diary.mood || '📖'}</span>
          </div>
          <div class="diary-content">${escapeHtml(diary.content)}</div>
          <div class="diary-actions">
            <button class="diary-action-btn" onclick="Diary.editDiary('${diary.id}')">✏️ 编辑</button>
            <button class="diary-action-btn delete" onclick="Diary.deleteDiary('${diary.id}')">🗑️ 删除</button>
          </div>
        </div>
      `;
    });
  });
  
  container.innerHTML = html;
}

// 全局引用
const openDiaryEditor = Diary.openDiaryEditor.bind(Diary);

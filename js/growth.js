/**
 * 成长手账 - 成长记录功能
 */

const Growth = {
  // 记录类型
  CATEGORIES: [
    { id: 'milestone', name: '里程碑', icon: '🎉', color: '#FF6B9D' },
    { id: 'height', name: '身高体重', icon: '📏', color: '#87CEEB' },
    { id: 'skill', name: '技能学习', icon: '📚', color: '#98D8C8' },
    { id: 'travel', name: '旅行足迹', icon: '✈️', color: '#FFB347' },
    { id: 'photo', name: '美好瞬间', icon: '📷', color: '#B19CD9' },
    { id: 'other', name: '其他', icon: '✨', color: '#FFD700' }
  ],
  
  // 打开成长记录编辑器
  openEditor(existingRecord = null) {
    const isEdit = !!existingRecord;
    const today = Storage.today();
    const recordDate = existingRecord ? existingRecord.date : today;
    const selectedCategory = existingRecord ? existingRecord.category : 'milestone';
    
    const categoriesHtml = this.CATEGORIES.map(cat => 
      `<div class="emoji-option ${selectedCategory === cat.id ? 'selected' : ''}" 
           onclick="Growth.selectCategory(this, '${cat.id}')" 
           style="font-size: 0.9rem;">
        ${cat.icon} ${cat.name}
      </div>`
    ).join('');
    
    const html = `
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? '编辑记录' : '添加记录'}</h2>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      
      <div class="form-group">
        <label class="form-label">日期</label>
        <input type="date" class="form-input" id="growthDate" value="${recordDate}" max="${today}">
      </div>
      
      <div class="form-group">
        <label class="form-label">类型</label>
        <div class="emoji-selector" id="categorySelector" style="gap: 8px;">
          ${categoriesHtml}
        </div>
      </div>
      
      <div class="form-group">
        <label class="form-label">标题</label>
        <input type="text" class="form-input" id="growthTitle" placeholder="例如：第一次学会走路" value="${existingRecord ? existingRecord.title : ''}" maxlength="30">
      </div>
      
      <div class="form-group">
        <label class="form-label">详细描述</label>
        <textarea class="form-textarea" id="growthContent" placeholder="详细记录这个美好的瞬间...">${existingRecord ? escapeHtml(existingRecord.content) : ''}</textarea>
      </div>
      
      <div class="form-group">
        <label class="form-label">标签（用逗号分隔）</label>
        <input type="text" class="form-input" id="growthTags" placeholder="例如：第一次, 重要, 开心" value="${existingRecord ? (existingRecord.tags || []).join(', ') : ''}">
      </div>
      
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">取消</button>
        <button class="btn-save" onclick="Growth.saveRecord(${isEdit ? `'${existingRecord.id}'` : 'null'})">保存</button>
      </div>
    `;
    
    openModal(html);
  },
  
  // 快速打开（app.js中引用）
  openGrowthEditor() {
    Growth.openEditor();
  },
  
  // 选择分类
  selectCategory(element, categoryId) {
    document.querySelectorAll('#categorySelector .emoji-option').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    document.getElementById('categorySelector').dataset.selectedCategory = categoryId;
  },
  
  // 保存记录
  saveRecord(recordId) {
    const date = document.getElementById('growthDate').value;
    const category = document.getElementById('categorySelector').dataset.selectedCategory || 'milestone';
    const title = document.getElementById('growthTitle').value.trim();
    const content = document.getElementById('growthContent').value.trim();
    const tagsInput = document.getElementById('growthTags').value.trim();
    
    if (!title) {
      showToast('请输入标题');
      return;
    }
    
    const tags = tagsInput ? tagsInput.split(/[,，]/).map(t => t.trim()).filter(t => t) : [];
    
    const growth = Storage.get(Storage.KEYS.GROWTH, []);
    
    if (recordId) {
      const index = growth.findIndex(g => g.id === recordId);
      if (index !== -1) {
        growth[index].date = date;
        growth[index].category = category;
        growth[index].title = title;
        growth[index].content = content;
        growth[index].tags = tags;
        growth[index].updatedAt = Date.now();
      }
      showToast('记录已更新');
    } else {
      const newRecord = {
        id: Storage.generateId(),
        date,
        category,
        title,
        content,
        tags,
        createdAt: Date.now()
      };
      growth.push(newRecord);
      showToast('记录已添加');
    }
    
    Storage.set(Storage.KEYS.GROWTH, growth);
    closeModal();
    refreshTabContent('growth');
    renderHome();
  },
  
  // 编辑记录
  editRecord(recordId) {
    const growth = Storage.get(Storage.KEYS.GROWTH, []);
    const record = growth.find(g => g.id === recordId);
    if (record) {
      this.openEditor(record);
    }
  },
  
  // 删除记录
  deleteRecord(recordId) {
    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">删除记录</h2>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      <p style="color: #666; margin-bottom: 20px;">确定要删除这条成长记录吗？</p>
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">取消</button>
        <button class="btn-save" style="background: linear-gradient(135deg, #FF6B6B, #FF8E8E);" onclick="Growth.confirmDelete('${recordId}')">删除</button>
      </div>
    `);
  },
  
  confirmDelete(recordId) {
    let growth = Storage.get(Storage.KEYS.GROWTH, []);
    growth = growth.filter(g => g.id !== recordId);
    Storage.set(Storage.KEYS.GROWTH, growth);
    closeModal();
    showToast('已删除');
    renderGrowth();
    renderHome();
  },
  
  // 获取分类信息
  getCategory(categoryId) {
    return this.CATEGORIES.find(c => c.id === categoryId) || this.CATEGORIES[this.CATEGORIES.length - 1];
  }
};

// ========== 成长记录列表渲染 ==========
function renderGrowth() {
  const container = document.getElementById('growthTimeline');
  const growth = Storage.get(Storage.KEYS.GROWTH, []);
  
  if (growth.length === 0) {
    container.innerHTML = '<div class="empty-state" style="padding: 40px 20px;"><div class="empty-emoji">🌱</div><p>还没有成长记录，添加第一条吧~</p></div>';
    return;
  }
  
  // 按日期倒序
  const sorted = [...growth].sort((a, b) => {
    const dateCompare = new Date(b.date) - new Date(a.date);
    if (dateCompare !== 0) return dateCompare;
    return b.createdAt - a.createdAt;
  });
  
  container.innerHTML = sorted.map(record => {
    const category = Growth.getCategory(record.category);
    
    return `
      <div class="growth-item" onclick="Growth.editRecord('${record.id}')">
        <div class="growth-date">
          ${category.icon} ${Storage.formatDate(record.date)}
        </div>
        <div class="growth-title">${escapeHtml(record.title)}</div>
        ${record.content ? `<div class="growth-content">${escapeHtml(record.content)}</div>` : ''}
        ${record.tags && record.tags.length > 0 ? `
          <div class="growth-tags">
            ${record.tags.map(tag => `<span class="growth-tag">#${escapeHtml(tag)}</span>`).join('')}
          </div>
        ` : ''}
        <div style="display: flex; gap: 10px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border);">
          <button class="diary-action-btn" onclick="event.stopPropagation(); Growth.editRecord('${record.id}')">✏️ 编辑</button>
          <button class="diary-action-btn delete" onclick="event.stopPropagation(); Growth.deleteRecord('${record.id}')">🗑️ 删除</button>
        </div>
      </div>
    `;
  }).join('');
}

// 全局引用
const openGrowthEditor = Growth.openGrowthEditor.bind(Growth);

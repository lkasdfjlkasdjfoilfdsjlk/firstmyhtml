// ====== 간단한 로컬 스토리지 래퍼 ======
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

// ====== 초기 상태 ======
const state = {
  categories: store.get('gallery.categories', ['전체', '여행', '일상']),
  photos: store.get('gallery.photos', [
    // 샘플 데이터
    {
      id: crypto.randomUUID(),
      title: '노을 빛 바다',
      src: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop',
      category: '여행',
      createdAt: Date.now() - 1000 * 60 * 60 * 24 * 10
    },
    {
      id: crypto.randomUUID(),
      title: '도시의 밤',
      src: 'https://images.unsplash.com/photo-1499346030926-9a72daac6c63?q=80&w=1200&auto=format&fit=crop',
      category: '일상',
      createdAt: Date.now() - 1000 * 60 * 60 * 24 * 3
    }
  ]),
  filter: '전체',
  query: ''
};

// ====== 엘리먼트 ======
const galleryEl = document.getElementById('gallery');
const filtersEl = document.getElementById('categoryFilters');
const addPhotoBtn = document.getElementById('addPhotoBtn');
const addCategoryBtn = document.getElementById('addCategoryBtn');
const searchInput = document.getElementById('searchInput');

const photoDialog = document.getElementById('photoDialog');
const photoForm = document.getElementById('photoForm');
const photoTitle = document.getElementById('photoTitle');
const photoUrl = document.getElementById('photoUrl');
const photoFile = document.getElementById('photoFile');
const photoCategory = document.getElementById('photoCategory');
const photoNewCategory = document.getElementById('photoNewCategory');
const previewImg = document.getElementById('previewImg');
const previewWrap = document.getElementById('previewWrap');
const savePhotoBtn = document.getElementById('savePhotoBtn');

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxCaption = document.getElementById('lightboxCaption');
const lightboxClose = document.querySelector('.lightbox-close');

const cardTpl = document.getElementById('photoCardTpl');

// ====== 렌더링 ======
function renderCategories() {
  if (!state.categories.includes('전체')) state.categories.unshift('전체');

  // filter buttons
  filtersEl.innerHTML = '';
  state.categories.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'filter-btn' + (state.filter === cat ? ' active' : '');
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      state.filter = cat;
      renderCategories();
      renderGallery();
    });
    filtersEl.appendChild(btn);
  });

  // select options in modal
  photoCategory.innerHTML = '';
  state.categories.filter(c => c !== '전체').forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat; opt.textContent = cat;
    photoCategory.appendChild(opt);
  });
}

function renderGallery() {
  galleryEl.innerHTML = '';

  const filtered = state.photos
    .filter(p => state.filter === '전체' ? true : p.category === state.filter)
    .filter(p => {
      if (!state.query) return true;
      const q = state.query.toLowerCase();
      return (p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.style.color = 'var(--muted)';
    empty.textContent = '표시할 사진이 없습니다.';
    galleryEl.appendChild(empty);
    return;
  }

  for (const p of filtered) {
    const card = cardTpl.content.firstElementChild.cloneNode(true);
    const img = card.querySelector('.thumb');
    const titleEl = card.querySelector('.title');
    const chip = card.querySelector('.chip');
    const del = card.querySelector('.delete');

    img.src = p.src;
    img.alt = p.title;
    titleEl.textContent = p.title;
    chip.textContent = p.category;

    // 이미지 클릭 → 라이트박스 오픈
    img.addEventListener('click', () => openLightbox(p));

    del.addEventListener('click', (ev) => {
      ev.stopPropagation(); // 클릭 버블 방지
      if (confirm('사진을 삭제할까요?')) {
        state.photos = state.photos.filter(x => x.id !== p.id);
        persist();
        renderGallery();
      }
    });

    galleryEl.appendChild(card);
  }

  // 간단한 CSS masonry 효과
  const rowHeight = parseInt(getComputedStyle(galleryEl).getPropertyValue('grid-auto-rows'));
  const rowGap = parseInt(getComputedStyle(galleryEl).getPropertyValue('gap'));
  const allCards = galleryEl.querySelectorAll('.photo-card');
  allCards.forEach(card => {
    const contentHeight = card.querySelector('.thumb').getBoundingClientRect().height
                        + card.querySelector('.meta').getBoundingClientRect().height;
    const rowSpan = Math.ceil((contentHeight + rowGap) / (rowHeight + rowGap));
    card.style.gridRowEnd = `span ${rowSpan}`;
  });
}

// ====== 라이트박스 ======
function openLightbox(photo){
  lightboxImg.src = photo.src;
  lightboxImg.alt = photo.title;
  lightboxCaption.textContent = `${photo.title} · ${photo.category}`;
  if (typeof lightbox.showModal === 'function') {
    lightbox.showModal();
  } else {
    lightbox.setAttribute('open','');
  }
}
function closeLightbox(){
  if (lightbox.open) lightbox.close();
}
lightboxClose.addEventListener('click', closeLightbox);
// 이미지 밖(오버레이) 클릭 시 닫기
lightbox.addEventListener('click', (e) => {
  const rect = lightboxImg.getBoundingClientRect();
  const clickedInsideImage =
    e.clientX >= rect.left && e.clientX <= rect.right &&
    e.clientY >= rect.top && e.clientY <= rect.bottom;
  if (!clickedInsideImage) closeLightbox();
});
// 확대된 이미지 클릭 시 다운/드래그 방지(선택)
lightboxImg.addEventListener('dragstart', e => e.preventDefault());

// ====== 동작들 ======
function persist() {
  store.set('gallery.categories', state.categories);
  store.set('gallery.photos', state.photos);
}

function openAddPhotoModal() {
  photoForm.reset();
  previewImg.src = '';
  previewWrap.style.display = 'none';
  renderCategories(); // refresh options

  if (typeof photoDialog.showModal === 'function') {
    photoDialog.showModal();
  } else {
    photoDialog.setAttribute('open', '');
  }
}

function addCategoryFlow() {
  const name = prompt('추가할 카테고리 이름을 입력하세요.');
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;
  if (state.categories.includes(trimmed)) {
    alert('이미 존재하는 카테고리입니다.');
    return;
  }
  state.categories.push(trimmed);
  persist();
  renderCategories();
}

async function readFileAsDataURL(file){
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

// ====== 이벤트 바인딩 ======
addPhotoBtn.addEventListener('click', openAddPhotoModal);
addCategoryBtn.addEventListener('click', addCategoryFlow);
searchInput.addEventListener('input', (e) => {
  state.query = e.target.value.trim();
  renderGallery();
});

photoFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    alert('이미지 파일을 선택하세요.');
    photoFile.value = '';
    return;
  }
  const dataUrl = await readFileAsDataURL(file);
  photoUrl.value = dataUrl; // 업로드 파일은 dataURL로 저장
  previewImg.src = dataUrl;
  previewWrap.style.display = 'flex';
});

photoUrl.addEventListener('input', (e) => {
  const val = e.target.value.trim();
  if (val) {
    previewImg.src = val;
    previewWrap.style.display = 'flex';
  } else {
    previewImg.removeAttribute('src');
    previewWrap.style.display = 'none';
  }
});

photoForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const title = photoTitle.value.trim();
  const url = photoUrl.value.trim();
  const newCat = photoNewCategory.value.trim();
  let cat = photoCategory.value;

  if (newCat) {
    if (!state.categories.includes(newCat)) {
      state.categories.push(newCat);
    }
    cat = newCat;
  }
  if (!title || !cat) {
    alert('제목과 카테고리를 입력하세요.');
    return;
  }
  if (!url) {
    alert('이미지 URL을 입력하거나 파일을 업로드하세요.');
    return;
  }

  const photo = {
    id: crypto.randomUUID(),
    title,
    src: url,
    category: cat,
    createdAt: Date.now()
  };
  state.photos.push(photo);
  persist();

  photoDialog.close();
  renderCategories();
  state.filter = '전체';
  renderCategories();
  renderGallery();
});

// ====== 초기화 ======
window.addEventListener('load', () => {
  renderCategories();
  renderGallery();
});

(function () {
  const form = document.getElementById('scent-quiz-form');
  const progressText = document.getElementById('quiz-progress');
  const resultsSection = document.getElementById('quiz-results');
  const resultsNote = document.getElementById('quiz-results-note');
  const resultsGrid = document.getElementById('quiz-results-grid');
  const retakeBtn = document.getElementById('retake-quiz-btn');

  const answers = {
    occasion: '',
    scentFamily: '',
    intensity: '',
    budget: ''
  };

  form.addEventListener('click', (e) => {
    const btn = e.target.closest('.quiz-option');
    if (!btn) return;
    const group = btn.closest('.option-grid').dataset.group;
    answers[group] = btn.dataset.value;

    btn.closest('.option-grid').querySelectorAll('.quiz-option').forEach((opt) => {
      opt.classList.toggle('selected', opt === btn);
    });

    const completed = Object.values(answers).filter(Boolean).length;
    progressText.textContent = `${completed} of 4 answered`;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!answers.occasion || !answers.scentFamily || !answers.intensity || !answers.budget) {
      showToast('Please select an answer for all 4 questions.', 'error');
      return;
    }

    try {
      const data = await apiFetch('/api/perfumes/quiz', {
        method: 'POST',
        body: answers
      });
      renderMatches(data.recommendations || [], data.relaxed);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  function renderMatches(items, relaxed) {
    resultsSection.style.display = 'block';
    resultsNote.textContent = relaxed
      ? 'Fewer than 3 exact matches were in stock, so we broadened budget/intensity to bring you the closest available scents.'
      : 'Tailored strictly to your 4 scent profile answers (in-stock only).';

    if (!items.length) {
      resultsGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>No in-stock perfumes are currently available.</p></div>';
      return;
    }

    const isAdmin = window.currentUser && window.currentUser.role === 'ADMIN';

    resultsGrid.innerHTML = items
      .map((p, index) => {
        const reasons = (p.match_reasons || []).map((r) => `<li>${escapeHtml(r)}</li>`).join('');
        return `
          <article class="card">
            <div class="perfume-card-img">
              <a href="/perfume.html?id=${p.perfume_id}">
                <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)} bottle">
              </a>
            </div>
            <div class="perfume-card-body">
              <div class="card-top-row">
                <span class="eyebrow">Match #${index + 1}</span>
                <span class="badge badge-conc">${escapeHtml(p.concentration)}</span>
              </div>
              <h3 class="perfume-title"><a href="/perfume.html?id=${p.perfume_id}">${escapeHtml(p.name)}</a></h3>
              <div class="muted" style="font-size:0.82rem;">${escapeHtml(p.brand)} &bull; ${escapeHtml(p.category_name)}</div>
              <ul style="margin:0.4rem 0; padding-left:1.1rem; font-size:0.82rem; color:var(--muted);">
                ${reasons || '<li>Curated in-stock recommendation</li>'}
              </ul>
              <div class="card-footer">
                <span class="price-tag">${formatCurrency(p.price)}</span>
                ${
                  !isAdmin
                    ? `<button class="btn btn-primary btn-sm" type="button" data-quiz-add="${p.perfume_id}">Add to Cart</button>`
                    : `<a class="btn btn-outline btn-sm" href="/perfume.html?id=${p.perfume_id}">Inspect</a>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    resultsSection.scrollIntoView({ behavior: 'smooth' });
  }

  resultsGrid.addEventListener('click', async (e) => {
    const addBtn = e.target.closest('[data-quiz-add]');
    if (!addBtn) return;
    try {
      const res = await apiFetch('/api/cart/items', {
        method: 'POST',
        body: { perfume_id: Number(addBtn.dataset.quizAdd), quantity: 1 }
      });
      setGuestCartFromServer(res.cart);
      updateCartBadge(res.cart.item_count);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  retakeBtn.addEventListener('click', () => {
    Object.keys(answers).forEach((k) => (answers[k] = ''));
    form.querySelectorAll('.quiz-option').forEach((opt) => opt.classList.remove('selected'));
    progressText.textContent = 'Select one option per question';
    resultsSection.style.display = 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  initLayout('quiz');
})();

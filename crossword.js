(() => {
  window.openPassageCrossword = function (root, goHome, puzzleIndex = 0) {
    const puzzles = window.CSAT_PLUS_CROSSWORDS;
    const { width, height, passage, setNumber, layout } = puzzles[puzzleIndex];
    const entries = layout.map(([word, row, col, down, clue], index) => ({
      word: word.toLowerCase(), clue, number: index + 1, down,
      cells: Array.from(word, (_, i) => (row + down * i) * width + col + (1 - down) * i)
    }));
    const values = new Map();
    const memberships = new Map();
    for (const entry of entries) {
      for (const cell of entry.cells) {
        if (!memberships.has(cell)) memberships.set(cell, []);
        memberships.get(cell).push(entry);
      }
    }
    let selected = entries[0];
    root.innerHTML = `
      <section class="crossword question-card">
        <button class="back-button" data-cross-home>‹ 지문 선택</button>
        <h1>Passage ${passage} · 크로스워드 ${setNumber}</h1>
        <label class="cross-select-label" for="cross-passage">퍼즐 선택</label>
        <select id="cross-passage">
          ${puzzles.map((puzzle, i) => `<option value="${i}" ${i === puzzleIndex ? 'selected' : ''}>Passage ${puzzle.passage} · 퍼즐 ${puzzle.setNumber}</option>`).join('')}
        </select>
        <p>영어 단서를 보고 단어를 입력하세요. 겹치는 칸의 글자가 힌트가 됩니다.</p>
        <section class="cross-bank" aria-labelledby="cross-bank-title">
          <h2 id="cross-bank-title">Word Bank</h2>
          <ul>${entries.map(entry => entry.word.toLowerCase()).sort().map(word => `<li>${word}</li>`).join('')}</ul>
        </section>
        <div class="cross-board" style="--cross-width: ${width}" aria-label="크로스워드 격자">
          ${Array.from({length: width * height}, (_, cell) => {
            const words = memberships.get(cell);
            const start = words?.find(word => word.cells[0] === cell);
            return words ? `<button class="cross-cell" type="button" tabindex="-1" data-cell="${cell}" aria-label="${Math.floor(cell / width) + 1}행 ${cell % width + 1}열"><small>${start?.number ?? ''}</small><span></span></button>` : '<span class="cross-empty" aria-hidden="true"></span>';
          }).join('')}
        </div>
        <form class="cross-form">
          <label for="cross-answer"></label>
          <div class="cross-entry">
            <input id="cross-answer" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="영어 단어 입력">
            <button class="primary-button" type="submit">단어 넣기</button>
          </div>
          <p class="cross-status" role="status"></p>
        </form>
        <button class="secondary-button" type="button" data-cross-check>정답 확인</button>
        <div class="cross-clues">
          ${[0, 1].map(down => `<section><h2>${down ? '세로' : '가로'}</h2>
            ${entries.filter(entry => entry.down === down).map(entry => `<button type="button" data-clue="${entry.number}">${entry.number}. ${entry.clue} (${entry.word.length})</button>`).join('')}
          </section>`).join('')}
        </div>
      </section>`;

    const input = root.querySelector('#cross-answer');
    const label = root.querySelector('label[for="cross-answer"]');
    const status = root.querySelector('.cross-status');
    const cellButtons = new Map([...root.querySelectorAll('[data-cell]')].map(button => [Number(button.dataset.cell), button]));
    const lettersFor = entry => entry.cells.map(cell => values.get(cell) || '').join('');
    const correct = entry => lettersFor(entry) === entry.word;

    function highlight() {
      for (const [cell, button] of cellButtons) {
        button.classList.toggle('is-active', selected.cells.includes(cell));
        button.querySelector('span').textContent = values.get(cell) || '';
      }
      root.querySelectorAll('[data-clue]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.clue) === selected.number)));
    }

    function select(entry, focus = false) {
      selected = entry;
      label.textContent = `${entry.number}번 ${entry.down ? '세로' : '가로'} · ${entry.clue} (${entry.word.length}글자)`;
      input.maxLength = entry.word.length;
      input.value = entry.cells.every(cell => values.has(cell)) ? lettersFor(entry) : '';
      highlight();
      if (focus) {
        input.focus({preventScroll: true});
        input.select();
      }
    }

    function placeWord() {
      const text = input.value.trim().toLowerCase();
      if (!text) return false;
      if (!/^[a-z]+$/.test(text) || text.length !== selected.word.length) {
        status.textContent = `영어 알파벳 ${selected.word.length}글자를 입력해 주세요.`;
        return false;
      }
      input.value = text;
      selected.cells.forEach((cell, index) => values.set(cell, text[index]));
      root.querySelectorAll('[data-clue]').forEach(button => button.classList.remove('cross-correct', 'cross-retry'));
      highlight();
      return true;
    }

    root.querySelector('[data-cross-home]').addEventListener('click', goHome);
    root.querySelector('#cross-passage').addEventListener('change', event => {
      window.openPassageCrossword(root, goHome, Number(event.target.value));
      root.querySelector('#cross-passage').focus();
    });
    root.querySelectorAll('[data-clue]').forEach(button => button.addEventListener('click', () => {
      status.textContent = '';
      select(entries[Number(button.dataset.clue) - 1], true);
    }));
    for (const [cell, button] of cellButtons) {
      button.addEventListener('click', () => {
        const words = memberships.get(cell);
        select(words[(words.indexOf(selected) + 1) % words.length], true);
      });
    }
    root.querySelector('.cross-form').addEventListener('submit', event => {
      event.preventDefault();
      if (!placeWord()) {
        if (!input.value.trim()) status.textContent = '단어를 입력해 주세요.';
        return;
      }
      const next = entries.slice(selected.number).concat(entries.slice(0, selected.number - 1))
        .find(entry => entry.cells.some(cell => !values.has(cell)));
      if (next) select(next, true);
      status.textContent = next ? '격자에 넣었어요. 다음 단서를 풀어보세요.' : '격자에 넣었어요. 정답을 확인해 보세요.';
    });
    root.querySelector('[data-cross-check]').addEventListener('click', () => {
      if (input.value.trim() && !placeWord()) return;
      const pending = entries.filter(entry => !correct(entry));
      root.querySelectorAll('[data-clue]').forEach(button => {
        const entry = entries[Number(button.dataset.clue) - 1];
        const filled = entry.cells.every(cell => values.has(cell));
        button.classList.toggle('cross-correct', correct(entry));
        button.classList.toggle('cross-retry', filled && !correct(entry));
      });
      if (pending.length) select(pending[0]);
      status.textContent = pending.length
        ? `${entries.length}개 중 ${entries.length - pending.length}개 정답. ${pending.map(entry => entry.number).join(', ')}번을 다시 풀어보세요.`
        : '8개 모두 정답입니다!';
    });
    select(selected);
  };
})();

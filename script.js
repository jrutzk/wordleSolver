document.addEventListener('DOMContentLoaded', () => {

	function clearGridAndUI() {
		// clear letters
		document.querySelectorAll('.letter').forEach(i => i.value = '');
		// clear toggle states
		document.querySelectorAll('.green.active, .yellow.active').forEach(b => b.classList.remove('active'));
		// clear suggestion boxes and next-guess
		const next = document.getElementById('next-guess'); if (next) next.value = '';
		const rem = document.getElementById('remaining-words'); if (rem) rem.value = '';
		const best = document.getElementById('best-next'); if (best) best.value = '';
	}

		function focusFirstInput() {
			const first = document.querySelector('.letter');
			if (first) {
				first.focus();
				first.select?.();
			}
		}

	const columns = document.querySelectorAll('.column');

	columns.forEach(col => {
		const green = col.querySelector('.green');
		const yellow = col.querySelector('.yellow');
		const input = col.querySelector('.letter');

		function toggle(button, other) {
			return () => {
				const becameActive = button.classList.toggle('active');
				if (becameActive && other) other.classList.remove('active');
			};
		}

		if (green) green.addEventListener('click', toggle(green, yellow));
		if (yellow) yellow.addEventListener('click', toggle(yellow, green));

		// Optional: allow clicking the letter input to clear states
		if (input) {
			input.addEventListener('input', (ev) => {
				// keep letter lowercase
				input.value = input.value.toLowerCase();

				// Auto-advance to next letter input when a character is entered
				if (input.value && input.value.length > 0) {
					const cols = Array.from(document.querySelectorAll('.column'));
					const idx = cols.indexOf(col);
					if (idx >= 0 && idx < cols.length - 1) {
						const nextInput = cols[idx + 1].querySelector('.letter');
						if (nextInput) {
							nextInput.focus();
							nextInput.select?.();
						}
					}
				}
			});

			// Handle Backspace navigation: clear current or move to previous when empty
			input.addEventListener('keydown', (ev) => {
				if (ev.key !== 'Backspace') return;
				const cols = Array.from(document.querySelectorAll('.column'));
				const idx = cols.indexOf(col);
				// If current has a value, clear it and keep focus here
				if (input.value && input.value.length > 0) {
					input.value = '';
					ev.preventDefault();
					return;
				}

				// If current is empty, move to previous and clear it
				if (idx > 0) {
					const prev = cols[idx - 1].querySelector('.letter');
					if (prev) {
						prev.focus();
						prev.value = '';
						ev.preventDefault();
					}
				}
			});
		}
	});

	const enter = document.getElementById('enter');
	if (enter) {
		async function submitGuess() {
			const cols = Array.from(document.querySelectorAll('.column'));
			const rows = cols.map((col, idx) => {
				const letter = (col.querySelector('.letter')?.value || '').toLowerCase();
				const state = col.querySelector('.green')?.classList.contains('active') ? 'green'
						: col.querySelector('.yellow')?.classList.contains('active') ? 'yellow'
						: 'black';
				return { pos: idx + 1, letter, state };
			});

			// Build structured data for server
			const greens = rows.filter(r => r.state === 'green' && r.letter).map(r => ({ pos: r.pos, letter: r.letter }));
			const yellows = rows.filter(r => r.state === 'yellow' && r.letter).map(r => ({ pos: r.pos, letter: r.letter }));
			// grey letters: only when not present in greens or yellows
			const knownLetters = new Set([...greens.map(g => g.letter), ...yellows.map(y => y.letter)]);
			const greysSet = new Set();
			rows.forEach(r => {
				if (r.state === 'black' && r.letter && !knownLetters.has(r.letter)) greysSet.add(r.letter);
			});
			const greys = Array.from(greysSet).map(letter => ({ letter }));

			console.log('Submitting:', { greens, yellows, greys });

			try {
				const res = await fetch('/submit', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ greens, yellows, greys })
				});
				if (!res.ok) throw new Error('Server error');
				// clear the input grid and UI immediately after submit
				clearGridAndUI();
				// refresh suggestion lists after successful submit
				await loadSuggestions();
				// focus first input so user can start the next guess quickly
				focusFirstInput();
			} catch (err) {
				console.error('Submit failed', err);
				// still clear UI so you don't leave toggles/letters around
				clearGridAndUI();
			}
		}

		enter.addEventListener('click', submitGuess);

		// Fetch remaining and best suggestion lists from server
		async function loadSuggestions() {
			try {
				const remRes = await fetch('/remaining');
				if (remRes.ok) {
					const remData = await remRes.json();
					const remaining = document.getElementById('remaining-words');
					if (remaining) remaining.value = Array.isArray(remData) ? remData.join('\n') : '';
				}

				// fetch the total count separately (may be larger than the limited list)
				const cntRes = await fetch('/remaining-count');
				if (cntRes.ok) {
					const cntData = await cntRes.json();
					const cntEl = document.getElementById('remaining-count');
					if (cntEl && typeof cntData.count === 'number') cntEl.textContent = `(${cntData.count})`;
				}

				const bestRes = await fetch('/best');
				if (bestRes.ok) {
					const bestData = await bestRes.json();
					const bestBox = document.getElementById('best-next');
					if (bestBox && Array.isArray(bestData)) {
						bestBox.value = bestData.map(r => (r.guess !== undefined ? `${r.guess} ${r.value}` : String(r))).join('\n');
					}
				}
			} catch (err) {
				console.error('Failed to load suggestions', err);
			}
		}

		// Load suggestions on startup
		loadSuggestions();

		// Click a line in the best-next box to populate the input boxes with that word
		const bestBox = document.getElementById('best-next');
		if (bestBox) {
			bestBox.addEventListener('click', (ev) => {
				const value = bestBox.value || '';
				const pos = bestBox.selectionStart || 0;
				const lines = value.split('\n');
				let idx = 0;
				let offset = 0;
				for (let i = 0; i < lines.length; i++) {
					const lineLen = lines[i].length + 1; // include newline
					if (pos < offset + lineLen) { idx = i; break; }
					offset += lineLen;
				}
				const line = (lines[idx] || '').trim();
				if (!line) return;
				// Assume format: "word [score]" — take first token as the word
				const word = line.split(/\s+/)[0].toLowerCase();
				if (!word || word.length < 1) return;
				// populate inputs
				document.querySelectorAll('.letter').forEach((inp, i) => {
					inp.value = (word[i] || '').toLowerCase();
				});
				// clear toggles
				document.querySelectorAll('.green.active, .yellow.active').forEach(b => b.classList.remove('active'));
				// focus first input
				focusFirstInput();
			});
		}

		// Reset button
		const resetBtn = document.getElementById('reset');
		if (resetBtn) {
			resetBtn.addEventListener('click', async () => {
				if (!confirm('Run wordle.reset(); commit; exit; on the server?')) return;
				try {
					const res = await fetch('/reset', { method: 'POST' });
					if (!res.ok) throw new Error('Reset failed');
					alert('Reset executed on server.');
					// clear UI after server reset
					clearGridAndUI();
					// refresh lists and focus first input
					await loadSuggestions();
					focusFirstInput();
				} catch (err) {
					console.error(err);
					alert('Reset failed — see console.');
				}
			});
		}

		// Allow pressing Enter while focused in any letter input to submit
		document.addEventListener('keydown', (ev) => {
			if (ev.key === 'Enter') {
				const active = document.activeElement;
				if (active && active.classList && active.classList.contains('letter')) {
					ev.preventDefault();
					submitGuess();
				}
			}
		});
	}
});


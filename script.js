document.addEventListener('DOMContentLoaded', () => {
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
			input.addEventListener('input', () => {
				// keep letter lowercase
				input.value = input.value.toLowerCase();
			});
		}
	});

	const enter = document.getElementById('enter');
	if (enter) {
		function submitGuess() {
			const cols = Array.from(document.querySelectorAll('.column'));
			const rows = cols.map((col, idx) => {
				const letter = (col.querySelector('.letter')?.value || '').toLowerCase();
				const state = col.querySelector('.green')?.classList.contains('active') ? 'green'
						: col.querySelector('.yellow')?.classList.contains('active') ? 'yellow'
						: 'black';
				return { pos: idx + 1, letter, state };
			});

			// Build placeholder INSERT SQL (batch insert)
			const values = rows.map(r => `(${r.pos}, '${r.letter.replace("'","''")}', '${r.state}')`).join(', ');
			const insertSQL = `INSERT INTO guesses (pos, letter, state) VALUES ${values};`;

			// Build placeholder SELECT SQL — replace with your actual query
			const selectSQL = `-- Example SELECT to compute next guess from your DB\n-- Replace with your actual SELECT based on the guesses table\nSELECT word FROM suggestions /* ...constraints... */ LIMIT 1;`;

			console.log('Generated INSERT SQL:\n', insertSQL);
			console.log('Generated SELECT SQL (placeholder):\n', selectSQL);

			// TODO: Replace the following simulated DB call with real fetch to your backend that runs the SQL.
			// Example: fetch('/api/query', { method: 'POST', body: JSON.stringify({ insert: insertSQL, select: selectSQL }) })

			// Simulate the SELECT result and autopopulate the next guess input
			const simulatedNextGuess = 'crate'; // placeholder result — replace when wiring DB
			const nextInput = document.getElementById('next-guess');
			if (nextInput) nextInput.value = simulatedNextGuess;
		}

		enter.addEventListener('click', submitGuess);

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


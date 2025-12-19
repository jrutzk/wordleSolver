button.addEventListener('click', () => {
  const column = button.closest('.column');
  const green = column.querySelector('.green');
  const yellow = column.querySelector('.yellow');

  green.classList.remove('active');
  yellow.classList.remove('active');

  button.classList.add('active');
});

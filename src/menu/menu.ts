// Menú único de la Sala y pantallas marcador. Solo DOM, sin lógica de juego.

const JUEGOS: { hash: string; nombre: string }[] = [
  { hash: '#hola', nombre: 'Hola' },
  { hash: '#quinto', nombre: 'Quinto' },
];

export function mostrarMenu(raiz: HTMLElement): void {
  raiz.replaceChildren();
  const titulo = document.createElement('h1');
  titulo.textContent = 'Game Lab';
  const lista = document.createElement('ul');
  lista.style.listStyle = 'none';
  lista.style.padding = '0';
  lista.style.textAlign = 'center';
  for (const juego of JUEGOS) {
    const item = document.createElement('li');
    const enlace = document.createElement('a');
    enlace.href = juego.hash;
    enlace.textContent = juego.nombre;
    enlace.style.color = '#8ab4f8';
    enlace.style.fontSize = '1.4rem';
    item.append(enlace);
    lista.append(item);
  }
  raiz.append(titulo, lista);
}

export function mostrarProximamente(raiz: HTMLElement, nombre: string): void {
  raiz.replaceChildren();
  const titulo = document.createElement('h1');
  titulo.textContent = `${nombre}, próximamente`;
  const volver = document.createElement('button');
  volver.type = 'button';
  volver.textContent = 'Volver al menú';
  volver.addEventListener('click', () => {
    location.hash = '';
  });
  raiz.append(titulo, volver);
}

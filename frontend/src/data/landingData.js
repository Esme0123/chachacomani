export const CARDS = [
  {
    id: 1, title: 'Estatuto Orgánico', effect: 'electric', enDesarrollo: false,
    icon: '⚖️', chapter: 'VIII Capítulos', color: '#E4D329',
    imagen: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80',
    desc: 'Marco legal fundamental que rige la estructura, organización y funcionamiento de la Cooperativa Minera.',
  },
  {
    id: 2, title: 'Reglamento Disciplinario', effect: 'glow', enDesarrollo: true,
    icon: '📋', chapter: '45 Artículos', color: '#48B3AF',
    imagen: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=800&q=80',
    desc: 'Normas de conducta y procedimientos disciplinarios para socios, directivos y trabajadores.',
  },
  {
    id: 3, title: 'Conciliación y Arbitraje', effect: 'electric', enDesarrollo: true,
    icon: '🤝', chapter: 'III Secciones', color: '#A7E399',
    imagen: 'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=800&q=80',
    desc: 'Procedimientos de resolución de conflictos internos mediante mediación, conciliación y arbitraje.',
  },
  {
    id: 4, title: 'Reglamento Electoral', effect: 'glow', enDesarrollo: true,
    icon: '🗳️', chapter: '32 Artículos', color: '#476EAE',
    imagen: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    desc: 'Normas que rigen los procesos de elección de directivos y representantes de la Cooperativa.',
  },
  {
    id: 5, title: 'Reglamento Interno', effect: 'electric', featured: true, enDesarrollo: false,
    icon: '📜', chapter: 'XII Títulos', color: '#F6FF99',
    imagen: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=800&q=80',
    desc: 'Normativa integral sobre operaciones diarias, derechos y obligaciones de todos los socios.',
  },
  {
    id: 6, title: 'Seguridad e Higiene', effect: 'glow', enDesarrollo: true,
    icon: '⛑️', chapter: 'ISO 45001', color: '#48B3AF',
    imagen: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
    desc: 'Protocolos de seguridad ocupacional, higiene industrial y gestión ambiental responsable.',
  },
  {
    id: 7,
    title: 'Ley General de Cooperativas',
    navTitle: 'Ley General de Cooperativas (Ley 356)',
    vista: 'ley-cooperativas',
    effect: 'electric',
    enDesarrollo: false,
    icon: '⚖️',
    chapter: 'IV Títulos · 112 Arts.',
    color: '#53a2c7',
    palette: {
      primary: '#324e90',
      secondary: '#53a2c7',
      accent: '#cfd610',
      cream: '#f8fdd8',
    },
    imagen: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80',
    desc: 'Ley N.º 356 de 11 de abril de 2013',
  },
  {
    id: 8,
    title: 'Reglamento Ley General de Cooperativas',
    navTitle: 'Reglamento Ley 356 (D.S. 1995)',
    vista: 'decreto-1995',
    effect: 'glow',
    enDesarrollo: false,
    icon: '📑',
    chapter: 'VIII Títulos · 100 Arts.',
    color: '#76ba99',
    palette: {
      primary: '#76ba99',
      secondary: '#adcf9f',
      olive: '#ced89e',
      accent: '#ffdcae',
    },
    imagen: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80',
    desc: 'Decreto Supremo N.º 1995 reglamentario de la Ley N.º 356',
  },
]

export const PALETTE = [
  { hex: '#0D0B61', name: 'Azul Profundo', eng: 'Deep Blue' },
  { hex: '#294669', name: 'Azul Medio', eng: 'Mid Blue' },
  { hex: '#478B8D', name: 'Turquesa Medio', eng: 'Teal' },
  { hex: '#E4D329', name: 'Oro', eng: 'Gold' },
  { hex: '#476EAE', name: 'Azul Cobalto', eng: 'Cobalt' },
  { hex: '#48B3AF', name: 'Turquesa Claro', eng: 'Light Teal' },
  { hex: '#A7E399', name: 'Verde Claro', eng: 'Light Green' },
  { hex: '#F6FF99', name: 'Amarillo Claro', eng: 'Light Yellow' },
]

export const BALL_COLORS = ['#0D0B61', '#294669', '#478B8D', '#E4D329', '#476EAE', '#48B3AF', '#A7E399', '#F6FF99']
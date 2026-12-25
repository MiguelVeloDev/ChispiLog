import type { Challenge } from '../features/local-data/model'

export const CHALLENGE_GROUPS: Array<{ category: string; titles: string[]; photo: string }> = [
  { category: 'Viajes y lugares', photo: 'temple', titles: [
    'Atardecer', 'El NüBel', 'Día de lluvia', 'Playa', 'Ciudad desde las alturas', 'En un libro', 'En una película', 'En Asia', 'En América', 'En Suiza', 'Desierto', 'Castillo', 'Lago', 'Bosque', 'Patrimonio de la Humanidad', 'Museo', 'Estadio de fútbol', 'Edificio famoso', 'Hotel especial', 'En un barco', 'Puente famoso', 'Isla volcánica', 'Parque nacional', 'Mercado tradicional', 'Estación de tren',
  ] },
  { category: 'Naturaleza y paisajes', photo: 'forest', titles: [
    'Nieve cayendo', 'Arcoíris', 'Cascada', 'Campo de flores', 'Aurora boreal', 'Setas silvestres', 'Verano', 'Invierno', 'Primavera', 'Otoño', 'Flor en primer plano', 'Reflejo en el agua', 'Paisaje espectacular', 'Cielo especialmente bonito', 'Naturaleza de noche',
  ] },
  { category: 'Animales', photo: 'wildlife', titles: [
    'Animal raro', 'Animal salvaje', 'Insecto', 'Animal marino', 'Vaca', 'Perro', 'Gato', 'Caballo', 'Animal exótico', 'Pájaro en pleno vuelo',
  ] },
  { category: 'Ciudades, objetos y escenas', photo: 'city', titles: [
    'Calle especialmente bonita', 'Plaza llena de vida', 'Ciudad de noche', 'Avión', 'Taxi', 'Coche deportivo', 'Objeto cotidiano original', 'A través de un cristal', 'Luces de neón', 'Sin personas',
  ] },
  { category: 'Técnicas y creatividad fotográfica', photo: 'book', titles: [
    'Blanco y negro', 'Exposición larga', 'Macro de un objeto', 'Una sombra protagonista', 'Encuadre simétrico', 'Primer plano desenfocado', 'Movimiento', 'Minimalista', 'Perspectiva diferente', 'De otra época', 'Encuadre holandés', 'A ras de suelo', 'Marco dentro del encuadre', 'Reflejo inesperado', 'Poca profundidad de campo', 'Líneas que guían la mirada', 'Composición diagonal', 'Contraste de luces y sombras', 'Punto de fuga', 'Perspectiva forzada',
  ] },
  { category: 'Retos de color', photo: 'sunset', titles: [
    'Rojo', 'Azul', 'Amarillo', 'Verde', 'Naranja', 'Morado', 'Rosa', 'Blanco', 'Negro', 'Gris', 'Marrón', 'Turquesa', 'Dorado', 'Plateado', 'Beige', 'Granate', 'Lavanda', 'Coral', 'Cian', 'Multicolor',
  ] },
  { category: 'Nosotros', photo: 'sunset', titles: [
    'Una foto de nosotros', 'Reflejados en un espejo', 'Nuestras sombras juntas', 'Dándonos un beso', 'Nuestras manos juntas', 'Una cita especial', 'Caminando de la mano', 'Abrazándonos', 'Enmarcados por un arco', 'Riéndonos juntos', 'En Suiza', 'En Asia', 'En América', 'En una playa', 'En una playa', 'En un lago', 'En la montaña', 'En un castillo', 'En una ciudad de noche', 'En un barco', 'En un tren', 'En un avión', 'En un pueblo desconocido', 'Contemplando un atardecer', 'Bajo un cielo estrellado', 'En un paisaje de montaña', 'Haciendo algo por primera vez', 'En un concierto', 'En un restaurante especial', 'Celebrando algo', 'Desde un punto elevado', 'Reflejados en un escaparate', 'En una calle espectacular', 'En una playa de aguas cristalinas', 'En silueta al atardecer', 'De espaldas', 'En silueta', 'Reflejados en el agua', 'Nuestros pies juntos', 'Desde muy lejos', 'Desde arriba', 'En blanco y negro', 'Desenfocados intencionadamente', 'A contraluz', 'Enmarcados por una puerta', 'Entre edificios iluminados', 'En un paisaje nevado', 'Reflejados en un lago', 'En un campo de flores', 'Integrados en un gran paisaje',
  ] },
]

const imageForCategory = (category: string, index: number, fallback: string) => {
  if (category === 'Viajes y lugares') {
    const travelImages = ['sunset', 'nuebel', 'rain', 'beach', 'city', 'book', 'city', 'temple', 'city', 'lake', 'desert', 'castle', 'lake', 'forest', 'temple', 'nuebel', 'nuebel', 'city', 'nuebel', 'beach', 'city', 'beach', 'forest', 'city', 'city']
    return travelImages[index]
  }
  return fallback
}

export const CHALLENGE_CATALOG: Challenge[] = CHALLENGE_GROUPS.flatMap(({ category, titles, photo }, groupIndex) => titles.map((title, index) => {
  const number = CHALLENGE_GROUPS.slice(0, groupIndex).reduce((total, group) => total + group.titles.length, 0) + index + 1
  return { id: `challenge-${String(number).padStart(3, '0')}`, number, title, description: '', category, referenceImage: imageForCategory(category, index, photo), active: true }
}))

export const CHALLENGE_TOTAL = CHALLENGE_CATALOG.length

export const REFERENCE_PHOTOS: Record<string, string> = {
  sunset: `${import.meta.env.BASE_URL}images/samples/sunset-hd.jpg`,
  nuebel: `${import.meta.env.BASE_URL}images/samples/restaurant-hd.jpg`,
  rain: `${import.meta.env.BASE_URL}images/samples/rain-hd.jpg`,
  beach: `${import.meta.env.BASE_URL}images/samples/beach-hd.jpg`,
  city: `${import.meta.env.BASE_URL}images/samples/city-hd.jpg`,
  book: `${import.meta.env.BASE_URL}images/samples/book-hd.jpg`,
  wildlife: `${import.meta.env.BASE_URL}images/samples/wildlife-hd.jpg`,
  lake: `${import.meta.env.BASE_URL}images/samples/lake-hd.jpg`,
  forest: `${import.meta.env.BASE_URL}images/samples/forest-hd.jpg`,
  desert: `${import.meta.env.BASE_URL}images/samples/desert-hd.jpg`,
  castle: `${import.meta.env.BASE_URL}images/samples/castle-hd.jpg`,
  temple: `${import.meta.env.BASE_URL}images/samples/temple-hd.jpg`,
}

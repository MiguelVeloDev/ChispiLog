import type { Challenge } from '../features/local-data/model'

const rows: Array<[string, string, string]> = [
  ['Atardecer', 'Paisajes', 'sunset'],
  ['El NüBel', 'Lugares', 'nuebel'],
  ['Día lluvioso', 'Momentos', 'rain'],
  ['Playa', 'Paisajes', 'beach'],
  ['Ciudad desde las alturas', 'Ciudades', 'city'],
  ['En un libro', 'Lugares', 'book'],
  ['Lugar de película', 'Lugares', 'city'],
  ['Blanco y negro', 'Momentos', 'rain'],
  ['Animal raro', 'Naturaleza', 'wildlife'],
  ['Nosotros', 'Nosotros', 'sunset'],
  ['En un país de Asia', 'Viajes', 'temple'],
  ['En un país de América', 'Viajes', 'city'],
  ['En Suiza', 'Viajes', 'lake'],
  ['Desierto', 'Paisajes', 'desert'],
  ['Castillo', 'Arquitectura', 'castle'],
  ['Lago', 'Naturaleza', 'lake'],
  ['Bosque', 'Naturaleza', 'forest'],
  ['Patrimonio de la Humanidad', 'Lugares', 'temple'],
  ['Museo', 'Arquitectura', 'nuebel'],
  ['Estadio de fútbol', 'Lugares', 'nuebel'],
  ['Edificio famoso', 'Arquitectura', 'city'],
  ['Nieve cayendo', 'Momentos', 'lake'],
  ['Arcoíris', 'Momentos', 'sunset'],
  ['Animal salvaje', 'Naturaleza', 'wildlife'],
  ['Campo de flores', 'Naturaleza', 'wildlife'],
  ['Hotel especial', 'Lugares', 'nuebel'],
  ['Concierto', 'Momentos', 'nuebel'],
  ['Primera vez', 'Momentos', 'city'],
  ['En un barco', 'Viajes', 'beach'],
  ['Reflejados en un espejo', 'Nosotros', 'lake'],
  ['Sombras juntos', 'Nosotros', 'sunset'],
]

export const CHALLENGE_CATALOG: Challenge[] = rows.map(([title, category, referenceImage], index) => ({
  id: `challenge-${String(index + 1).padStart(2, '0')}`,
  number: index + 1,
  title,
  description: '',
  category,
  referenceImage,
  active: true,
}))

export const CHALLENGE_TOTAL = 50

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

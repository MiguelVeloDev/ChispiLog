import type { Challenge } from '../features/local-data/model'

const rows: Array<[string, string, string]> = [
  ['Un atardecer', 'Paisajes', 'sunset'],
  ['El NüBel', 'Lugares', 'nuebel'],
  ['Un día de lluvia', 'Momentos', 'rain'],
  ['Una playa', 'Paisajes', 'beach'],
  ['Una ciudad desde las alturas', 'Ciudades', 'city'],
  ['Un lugar que salga en un libro', 'Lugares', 'book'],
  ['Un lugar que salga en una película', 'Lugares', 'city'],
  ['Una foto en blanco y negro', 'Momentos', 'rain'],
  ['Un animal raro', 'Naturaleza', 'wildlife'],
  ['Una foto de nosotros', 'Nosotros', 'sunset'],
  ['Una foto en un país de Asia', 'Viajes', 'temple'],
  ['Una foto en un país de América', 'Viajes', 'city'],
  ['Una foto en Suiza', 'Viajes', 'lake'],
  ['Un desierto', 'Paisajes', 'desert'],
  ['Un castillo', 'Arquitectura', 'castle'],
  ['Un lago', 'Naturaleza', 'lake'],
  ['Un bosque', 'Naturaleza', 'forest'],
  ['Un lugar Patrimonio de la Humanidad', 'Lugares', 'temple'],
  ['Un museo', 'Arquitectura', 'nuebel'],
  ['Un estadio de fútbol', 'Lugares', 'nuebel'],
  ['Un edificio famoso', 'Arquitectura', 'city'],
  ['Una foto con nieve cayendo', 'Momentos', 'lake'],
  ['Una foto con un arcoíris', 'Momentos', 'sunset'],
  ['Un animal salvaje', 'Naturaleza', 'wildlife'],
  ['Un campo lleno de flores', 'Naturaleza', 'wildlife'],
  ['Un hotel especial', 'Lugares', 'nuebel'],
  ['Un concierto', 'Momentos', 'nuebel'],
  ['Hacer algo por primera vez', 'Momentos', 'city'],
  ['Una foto en un barco', 'Viajes', 'beach'],
  ['Una foto nuestra reflejados en un espejo', 'Nosotros', 'lake'],
  ['Una foto de nuestras sombras juntos', 'Nosotros', 'sunset'],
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

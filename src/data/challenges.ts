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
  ['Un animal raro', 'Naturaleza', 'beach'],
  ['Una foto de nosotros', 'Nosotros', 'sunset'],
  ['Una foto en un país de Asia', 'Viajes', 'city'],
  ['Una foto en un país de América', 'Viajes', 'beach'],
  ['Una foto en Suiza', 'Viajes', 'sunset'],
  ['Un desierto', 'Paisajes', 'beach'],
  ['Un castillo', 'Arquitectura', 'city'],
  ['Un lago', 'Naturaleza', 'sunset'],
  ['Un bosque', 'Naturaleza', 'rain'],
  ['Un lugar Patrimonio de la Humanidad', 'Lugares', 'city'],
  ['Un museo', 'Arquitectura', 'nuebel'],
  ['Un estadio de fútbol', 'Lugares', 'nuebel'],
  ['Un edificio famoso', 'Arquitectura', 'city'],
  ['Una foto con nieve cayendo', 'Momentos', 'rain'],
  ['Una foto con un arcoíris', 'Momentos', 'sunset'],
  ['Un animal salvaje', 'Naturaleza', 'beach'],
  ['Un campo lleno de flores', 'Naturaleza', 'sunset'],
  ['Un hotel especial', 'Lugares', 'nuebel'],
  ['Un concierto', 'Momentos', 'nuebel'],
  ['Hacer algo por primera vez', 'Momentos', 'city'],
  ['Una foto en un barco', 'Viajes', 'beach'],
  ['Una foto nuestra reflejados en un espejo', 'Nosotros', 'nuebel'],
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
  sunset: `${import.meta.env.BASE_URL}images/samples/sunset.jpg`,
  nuebel: `${import.meta.env.BASE_URL}images/samples/restaurant.jpg`,
  rain: `${import.meta.env.BASE_URL}images/samples/rain.jpg`,
  beach: `${import.meta.env.BASE_URL}images/samples/beach.jpg`,
  city: `${import.meta.env.BASE_URL}images/samples/city.jpg`,
  book: `${import.meta.env.BASE_URL}images/samples/book.jpg`,
}

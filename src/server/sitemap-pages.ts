/** Addresses of one build sitemap: three languages each must stay under the 50,000 a file may hold. */
export const PER_FILE = 5000
export const pages = (count: number, size: number) => Math.ceil(count / size)

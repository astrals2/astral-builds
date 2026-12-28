import NextLink from 'next/link'
import type { ComponentProps } from 'react'

/** A link that does not fetch its page before it is wanted. A list of hundreds would otherwise render hundreds of pages. */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />
}

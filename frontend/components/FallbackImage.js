import Image from 'next/image'
import { useState, useEffect } from 'react'

export default function FallbackImage({ src, alt, width = 400, height = 300, style = {}, className = '' }) {
  const placeholder = '/placeholder.svg'
  const [imgSrc, setImgSrc] = useState(src || placeholder)
  const [isLocal, setIsLocal] = useState(false)

  // keep prop changes in sync and detect if it's a local path
  useEffect(() => {
    if (src) {
      // If src starts with /, /uploads, or http:// localhost, it's local
      const isLocalPath = src.startsWith('/') || src.includes('localhost') || src.includes('127.0.0.1')
      setIsLocal(isLocalPath)
      setImgSrc(src)
    } else {
      setImgSrc(placeholder)
      setIsLocal(false)
    }
  }, [src])

  function handleError() {
    if (imgSrc !== placeholder) setImgSrc(placeholder)
  }

  // Use regular img tag for local files, Image for remote URLs
  if (isLocal) {
    return (
      <img
        src={imgSrc}
        alt={alt || 'image'}
        style={{
          width: style.width || '100%',
          height: style.height || 'auto',
          ...style
        }}
        className={className}
        onError={handleError}
      />
    )
  }

  return (
    <Image
      src={imgSrc}
      alt={alt || 'image'}
      width={width}
      height={height}
      style={style}
      className={className}
      onError={handleError}
      sizes="(max-width: 600px) 100vw, 400px"
    />
  )
}

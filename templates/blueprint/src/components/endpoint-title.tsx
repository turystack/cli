type EndpointTitleProps = {
  method: string
  title: string
}

/** Título de uma operação no menu: o método HTTP em selo, depois o nome. */
export function EndpointTitle({ method, title }: EndpointTitleProps) {
  return (
    <span
      className="docs-endpoint"
      title={`${method} ${title}`}
    >
      <span
        className="docs-endpoint__method"
        data-method={method.toLowerCase()}
      >
        {method === 'DELETE' ? 'DEL' : method}
      </span>
      <span className="docs-endpoint__title">{title}</span>
    </span>
  )
}

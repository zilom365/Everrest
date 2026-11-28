import { useState } from 'react'
import { Search } from 'lucide-react'
import Button from '../ui/Button.jsx'

export default function CemeterySearchForm({ compact = false }) {
  const [query, setQuery] = useState('')

  return (
    <form action="/find" method="get" className={`flex w-full flex-col gap-3 sm:flex-row ${compact ? '' : 'max-w-[610px]'}`}>
      <label className="flex min-h-[58px] flex-1 items-center gap-3 rounded-full border border-forest/10 bg-paper px-5 shadow-sm focus-within:border-forest/40">
        <Search size={19} className="shrink-0 text-stone" aria-hidden="true" />
        <span className="sr-only">Search a name, cemetery, or location</span>
        <input
          type="search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, cemetery, or location"
          className="min-w-0 flex-1 bg-transparent text-sm text-forest outline-none placeholder:text-stone/70"
          required
        />
      </label>
      <Button type="submit" className="min-h-[58px] px-7">Search</Button>
    </form>
  )
}

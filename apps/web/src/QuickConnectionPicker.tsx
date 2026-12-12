import { useEffect, useRef, useState } from 'react'
import type { Catalog } from '@tavern/contracts'
import { Icon } from './icons.tsx'
import type { Translator } from './workspace.tsx'

export function QuickConnectionPicker({
  catalog,
  connectionLabel,
  connectionNote,
  connected,
  selecting,
  error,
  t,
  demoLabel,
  onSelect,
  onManage,
  onClose
}:{
  catalog: Catalog
  connectionLabel: string
  connectionNote: string
  connected: boolean
  selecting: boolean
  error: string
  t: Translator
  demoLabel: string
  onSelect: (id: string) => Promise<void> | void
  onManage: () => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const id = requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(id)
  }, [])
  const normalized = query.trim().toLocaleLowerCase()
  const activeProfile = catalog.profiles.find(p => p.id === catalog.selected)

  const demoMatches = !normalized ||
    demoLabel.toLocaleLowerCase().includes(normalized) ||
    'demo'.includes(normalized) ||
    'offline'.includes(normalized) ||
    'local'.includes(normalized)

  const matchingProfiles = catalog.profiles.filter(p =>
    !normalized ||
    p.name.toLocaleLowerCase().includes(normalized) ||
    p.model.toLocaleLowerCase().includes(normalized)
  )

  return <>
    <button type="button" className="close icon" aria-label={t('Close', 'Fechar')} disabled={selecting} onClick={onClose}>
      <Icon name="close"/>
    </button>
    <p className="quickPickerIntro">
      {t(
        'Choose a saved connection and model pair for chat. Selecting a profile preserves existing authorization checks.',
        'Escolha uma conexão e modelo salvos para conversar. Trocar de perfil preserva as verificações de autorização.'
      )}
    </p>
    <div className="quickPickerCurrent" data-connected={connected}>
      <div>
        <span className="quickPickerMetaLabel">{t('Current selection', 'Seleção atual')}</span>
        <strong>{activeProfile ? activeProfile.name : demoLabel}</strong>
        <span className="quickPickerModel">
          {activeProfile
            ? (activeProfile.model || t('Missing model ID', 'ID do modelo ausente'))
            : t('Scripted local replies', 'Respostas locais pré-escritas')}
        </span>
      </div>
      <div className="quickPickerStatusBlock">
        <span className="quickPickerStatusBadge" data-connected={connected}>{connectionLabel}</span>
        {connectionNote && <small>{connectionNote}</small>}
      </div>
    </div>
    <label className="quickPickerSearch">
      <span>{t('Search profiles or models', 'Buscar perfis ou modelos')}</span>
      <input
        ref={searchRef}
        type="search"
        value={query}
        disabled={selecting}
        maxLength={128}
        placeholder={t('Filter by name or model ID…', 'Filtrar por nome ou ID do modelo…')}
        onChange={e => setQuery(e.target.value)}
      />
    </label>
    {error && <p role="alert" className="notice">{error}</p>}
    <div className="quickPickerList" role="region" aria-label={t('Available profiles', 'Perfis disponíveis')}>
      {demoMatches && <button
        type="button"
        className="quickPickerItem"
        aria-pressed={catalog.selected === 'demo'}
        disabled={selecting}
        onClick={() => void onSelect('demo')}
      >
        <span className="quickPickerItemHead">
          <span className="quickPickerName truncate" title={demoLabel}>{demoLabel}</span>
          <span className="quickPickerState">
            {catalog.selected === 'demo' ? t('Selected', 'Selecionado') : ''}
          </span>
        </span>
        <span className="quickPickerItemMeta truncate">
          {t('Scripted local replies · No external requests', 'Respostas locais pré-escritas · Sem solicitações externas')}
        </span>
      </button>}
      {matchingProfiles.map(item => {
        const selected = catalog.selected === item.id
        const missing = !item.model
        return <button
          key={item.id}
          type="button"
          className="quickPickerItem"
          aria-pressed={selected}
          disabled={selecting}
          onClick={() => void onSelect(item.id)}
        >
          <span className="quickPickerItemHead">
            <span className="quickPickerName truncate" title={item.name}>{item.name}</span>
            <span className="quickPickerState">
              {selected ? t('Selected', 'Selecionado') : missing ? t('Missing model', 'Sem modelo') : ''}
            </span>
          </span>
          <span
            className={'quickPickerItemMeta truncate' + (missing ? ' quickPickerMissing' : ' quickPickerModel')}
            title={item.model || undefined}
          >
            {item.model || t('No model ID saved · Configure in Settings', 'Nenhum ID de modelo salvo · Configure em Configurações')}
          </span>
        </button>
      })}
      {catalog.profiles.length === 0 && !normalized && <p className="quickPickerEmpty">
        {t(
          'No saved provider profiles yet. Add a connection and model ID in Settings.',
          'Nenhum perfil de provedor salvo ainda. Adicione uma conexão e um ID de modelo em Configurações.'
        )}
      </p>}
      {!demoMatches && matchingProfiles.length === 0 && <div className="quickPickerEmpty">
        <p>{t('No matching profiles or models.', 'Nenhum perfil ou modelo correspondente.')}</p>
        <button type="button" className="outline" onClick={() => setQuery('')}>
          {t('Clear search', 'Limpar busca')}
        </button>
      </div>}
    </div>
    <div className="quickPickerFoot">
      <button type="button" className="outline" disabled={selecting} onClick={onManage}>
        <Icon name="sliders"/>{t('Manage in Settings', 'Gerenciar em Configurações')}
      </button>
      <button type="button" className="outline" disabled={selecting} onClick={onClose}>
        {t('Close', 'Fechar')}
      </button>
    </div>
  </>
}

import { useEffect, useState } from 'react'
import { useStore } from '../context/StoreContext'
import { db, downloadCsv, run, when } from './lib'

export default function Messages() {
  const { toast } = useStore()
  const [tab, setTab] = useState('messages')
  const [msgs, setMsgs] = useState(null)
  const [subs, setSubs] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    run(db.from('support_messages').select('*').order('created_at', { ascending: false }).limit(1000)).then(setMsgs).catch((e) => setErr(e.message))
    run(db.from('newsletter_subscribers').select('*').order('created_at', { ascending: false })).then(setSubs).catch((e) => setErr(e.message))
  }, [])

  const delMsg = async (m) => {
    if (!window.confirm('Delete this message?')) return
    try { await run(db.from('support_messages').delete().eq('id', m.id)); setMsgs((l) => l.filter((x) => x.id !== m.id)) } catch (e) { toast(e.message, 'err') }
  }
  const delSub = async (s) => {
    if (!window.confirm(`Unsubscribe ${s.email}?`)) return
    try { await run(db.from('newsletter_subscribers').delete().eq('email', s.email)); setSubs((l) => l.filter((x) => x.email !== s.email)) } catch (e) { toast(e.message, 'err') }
  }

  if (err) return <p className="adm-error">{err}</p>
  return (
    <>
      <header className="adm-head">
        <h1>Messages</h1>
        {tab === 'subs' && subs?.length > 0 && <button className="adm-btn" onClick={() => downloadCsv('drop-alert-subscribers', subs.map(({ email, created_at }) => ({ email, subscribed: created_at })))}>Export CSV</button>}
      </header>
      <div className="adm-tabs">
        <button className={tab === 'messages' ? 'is-on' : ''} onClick={() => setTab('messages')}>Contact messages {msgs && `(${msgs.length})`}</button>
        <button className={tab === 'subs' ? 'is-on' : ''} onClick={() => setTab('subs')}>Drop-alert subscribers {subs && `(${subs.length})`}</button>
      </div>
      {tab === 'messages' && (
        <div className="adm-msgs">
          {!msgs && <div className="adm-loading"><span className="spinner" /></div>}
          {msgs?.map((m) => (
            <article key={m.id} className="adm-card">
              <div className="adm-card-head">
                <span><b>{m.name || 'No name'}</b> · <a href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to FlipDrip')}`}>{m.email}</a></span>
                <small className="adm-muted">{when(m.created_at)}</small>
              </div>
              <p className="adm-pre">{m.message}</p>
              <div className="adm-row">
                <a className="adm-btn adm-btn--sm" href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to FlipDrip')}`}>Reply by email</a>
                <button className="adm-btn adm-btn--sm adm-danger" onClick={() => delMsg(m)}>Delete</button>
              </div>
            </article>
          ))}
          {msgs && !msgs.length && <p className="adm-empty">No messages yet.</p>}
        </div>
      )}
      {tab === 'subs' && (
        <section className="adm-card adm-card--flush">
          <table className="adm-table">
            <thead><tr><th>Email</th><th>Subscribed</th><th /></tr></thead>
            <tbody>
              {subs?.map((s) => (
                <tr key={s.email}><td>{s.email}</td><td>{when(s.created_at)}</td><td className="adm-actions"><button className="adm-btn adm-btn--sm adm-danger" onClick={() => delSub(s)}>Remove</button></td></tr>
              ))}
              {subs && !subs.length && <tr><td colSpan={3} className="adm-empty">No subscribers yet.</td></tr>}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}

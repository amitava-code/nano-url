import { useState, useEffect } from 'react'
import axios from "axios"

import "./App.css";

const BASE_SHORT_URL = "http://localhost:3000"

function App() {

  const [ urls, setUrls ] = useState([])
  const [ inputValue, setInputValue ] = useState("")
  const [ currentUrl, setCurrentUrl ] = useState(null)
  const [ copiedId, setCopiedId ] = useState(null)

  async function fetchUrls() {
    try {
      const response = await axios.get("/api/url")
      setUrls(response.data.data.urls)
    } catch (err) {
      console.error("fetch failed:", err.response?.data || err.message)
    }
  }

  async function createShortUrl() {
    const value = inputValue.trim()
    if (!value) return

    try {
      const response = await axios.post("/api/url", { url: value })

      setCurrentUrl({
        originalUrl: response.data.data.originalUrl,
        shortCode: response.data.data.shortCode
      })
      setInputValue("")
      fetchUrls()
    } catch (err) {
      console.error("create failed:", err.response?.data || err.message)
    }
  }

  async function deleteUrl(id) {
    try {
      await axios.delete(`/api/url/${id}`)
      fetchUrls()
    } catch (err) {
      console.error("delete failed:", err.response?.data || err.message)
    }
  }

  async function copyUrl(url) {
    try {
      await navigator.clipboard.writeText(`${BASE_SHORT_URL}/${url.shortCode}`)
      setCopiedId(url._id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch (err) {
      console.error("copy failed:", err.message)
    }
  }

  useEffect(() => {
    fetchUrls()
  }, [])

  return (
    <main className='p-10 flex flex-col gap-4'>
      <div className='w-full max-w-4xl p-2 flex gap-2'>
        <input
          type="text"
          placeholder='Enter Long URL'
          value={inputValue}
          className='border rounded w-full p-2'
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") createShortUrl() }}
        />
        <button
          className='rounded p-2 bg-orange-600 text-white cursor-pointer'
          onClick={createShortUrl}
        >Shorten</button>
      </div>

      {currentUrl && (
        <div className='w-full max-w-4xl p-2'>
          <p className='text-sm text-neutral-500'>Your short link:</p>
          <a
            className='text-orange-600 underline'
            href={`${BASE_SHORT_URL}/${currentUrl.shortCode}`}
            target='_blank'
            rel='noreferrer'
          >
            {`${BASE_SHORT_URL}/${currentUrl.shortCode}`}
          </a>
        </div>
      )}

      <div className='w-full max-w-4xl p-2 flex flex-col gap-2'>
        {urls.length === 0 && (
          <p className='text-neutral-500'>No URLs yet. Shorten one above.</p>
        )}

        {urls.map(url => (
          <div
            key={url._id}
            className='border border-neutral-200 p-2 flex gap-8 justify-evenly items-center'
          >
            <a
              href={`${BASE_SHORT_URL}/${url.shortCode}`}
              target='_blank'
              rel='noreferrer'
            >{url.shortCode}</a>
            <p className='truncate'>{url.originalUrl}</p>
            <p>{url.clicks}</p>
            <div className='flex gap-2'>
              <button
                onClick={() => copyUrl(url)}
                className='p-2 rounded bg-orange-600 text-white cursor-pointer'
              >{copiedId === url._id ? "COPIED" : "COPY"}</button>
              <button
                onClick={() => deleteUrl(url._id)}
                className='p-2 rounded bg-orange-600 text-white cursor-pointer'
              >DELETE</button>
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}

export default App
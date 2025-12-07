import { useState, useRef, useEffect } from 'react'
import { X, Play, Pause, Volume2, VolumeX, Maximize2, ExternalLink } from 'lucide-react'
import './VideoModal.css'

function VideoModal({ isOpen, onClose }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const videoRef = useRef(null)

  useEffect(() => {
    if (isOpen && videoRef.current) {
      // Автоматически запускаем видео при открытии
      videoRef.current.play().catch(() => {
        // Игнорируем ошибки автозапуска
      })
      setIsPlaying(true)
    } else if (!isOpen && videoRef.current) {
      videoRef.current.pause()
      setIsPlaying(false)
    }
  }, [isOpen])

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted
      setIsMuted(!isMuted)
    }
  }

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value)
    if (videoRef.current) {
      videoRef.current.volume = newVolume
      setVolume(newVolume)
      setIsMuted(newVolume === 0)
    }
  }

  const handleFullscreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen()
      } else if (videoRef.current.webkitRequestFullscreen) {
        videoRef.current.webkitRequestFullscreen()
      } else if (videoRef.current.mozRequestFullScreen) {
        videoRef.current.mozRequestFullScreen()
      }
    }
  }

  if (!isOpen) return null

  return (
    <div className="video-modal-overlay" onClick={onClose}>
      <div className="video-modal" onClick={(e) => e.stopPropagation()}>
        <div className="video-modal-header">
          <div className="video-modal-header-left">
            <h3>Презентация LinkAgro</h3>
            <a 
              href="https://linkagrouz.netlify.app/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="video-site-link"
            >
              <ExternalLink size={16} />
              Перейти на сайт
            </a>
          </div>
          <button className="video-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        
        <div className="video-container">
          <video
            ref={videoRef}
            src="/video.mp4"
            className="video-player"
            controls={false}
            loop
            playsInline
          />
          
          <div className="video-controls">
            <button className="video-control-btn" onClick={togglePlay}>
              {isPlaying ? <Pause size={18} /> : <Play size={18} />}
            </button>
            
            <div className="volume-control">
              <button className="video-control-btn" onClick={toggleMute}>
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={volume}
                onChange={handleVolumeChange}
                className="volume-slider"
              />
            </div>
            
            <button className="video-control-btn" onClick={handleFullscreen}>
              <Maximize2 size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default VideoModal


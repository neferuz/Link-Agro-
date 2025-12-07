import { Map, Layers, X, MapPin, Square, Hexagon, History, Navigation, Satellite, Droplet, AlertTriangle, Mountain, LocateFixed } from 'lucide-react'
import './Toolbar.css'

function Toolbar({ activeLayer, onLayerChange, onClearSelection, onOpenCoordinateInput, onStartDrawing, onShowHistory, hasSelectedArea }) {
  const layers = [
    { id: 'satellite', name: 'Спутник', icon: Satellite },
    { id: 'ndvi', name: 'NDVI', icon: Layers },
    { id: 'moisture', name: 'Влажность', icon: Droplet },
    { id: 'stress', name: 'Стресс', icon: AlertTriangle },
    { id: 'terrain', name: 'Рельеф', icon: Mountain }
  ]

  return (
    <div className="toolbar">
      <div className="toolbar-left">
        <div className="logo">
          <Map size={24} />
          <span>LinkAgro</span>
        </div>
      </div>
      
      <div className="toolbar-center">
        <div className="layer-selector">
          <Layers size={18} />
          <span className="layer-label">Слои:</span>
          {layers.map(layer => {
            const IconComponent = layer.icon
            return (
              <button
                key={layer.id}
                className={`layer-btn ${activeLayer === layer.id ? 'active' : ''}`}
                onClick={() => onLayerChange(layer.id)}
                title={layer.name}
              >
                <IconComponent size={18} className="layer-icon" />
                <span className="layer-name">{layer.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="toolbar-right">
        <div className="draw-buttons">
          <button 
            className="draw-btn" 
            onClick={() => onStartDrawing('polygon')}
            title="Нарисовать многоугольник"
          >
            <Hexagon size={18} />
            <span>Полигон</span>
          </button>
          <button 
            className="draw-btn" 
            onClick={() => onStartDrawing('rectangle')}
            title="Нарисовать прямоугольник"
          >
            <Square size={18} />
            <span>Квадрат</span>
          </button>
        </div>
        {hasSelectedArea && (
          <button className="history-btn" onClick={onShowHistory} title="История снимков">
            <History size={18} />
            История
          </button>
        )}
        <button className="coordinate-btn" onClick={onOpenCoordinateInput}>
          <MapPin size={18} />
          Координаты
        </button>
        <button className="clear-btn" onClick={onClearSelection}>
          <X size={18} />
          Очистить
        </button>
      </div>
    </div>
  )
}

export default Toolbar


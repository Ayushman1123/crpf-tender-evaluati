import { useState, useCallback } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { UploadSimple, FilePdf, FileDoc, Spinner } from '@phosphor-icons/react'
import { createTenderAndExtractCriteria } from '@/lib/backendApi'
import type { Criterion } from '@/lib/types'

interface TenderUploadProps {
  onCriteriaExtracted: (payload: { tenderId: string; criteria: Criterion[] }) => void
}

export function TenderUpload({ onCriteriaExtracted }: TenderUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    setError(null)

    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) {
      if (
        droppedFile.type === 'application/pdf' ||
        droppedFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        setFile(droppedFile)
      } else {
        setError('Please upload a PDF or DOCX file')
      }
    }
  }, [])

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null)
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
    }
  }

  const handleExtractCriteria = async () => {
    if (!file) return

    setIsProcessing(true)
    setError(null)

    try {
      const payload = await createTenderAndExtractCriteria(file)
      onCriteriaExtracted(payload)
    } catch (err) {
      setError('Failed to extract criteria. Please try again.')
      console.error(err)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Upload Tender Document</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Upload the RFP document to extract eligibility criteria
        </p>
      </div>

      <Card
        className={`border-2 border-dashed transition-colors ${
          dragActive ? 'border-primary bg-primary/5' : 'border-border'
        }`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        <div className="p-12 flex flex-col items-center justify-center text-center">
          {!file ? (
            <>
              <UploadSimple size={48} className="text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Drop tender document here</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Supports PDF and DOCX files
              </p>
              <label htmlFor="file-upload">
                <Button asChild>
                  <span className="cursor-pointer">Browse Files</span>
                </Button>
              </label>
              <input
                id="file-upload"
                type="file"
                className="hidden"
                accept=".pdf,.docx"
                onChange={handleFileInput}
              />
            </>
          ) : (
            <>
              <div className="mb-4">
                {file.type === 'application/pdf' ? (
                  <FilePdf size={48} className="text-destructive" />
                ) : (
                  <FileDoc size={48} className="text-primary" />
                )}
              </div>
              <h3 className="text-lg font-medium mb-1">{file.name}</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
              <div className="flex gap-2">
                <Button onClick={handleExtractCriteria} disabled={isProcessing}>
                  {isProcessing && <Spinner className="animate-spin mr-2" size={16} />}
                  {isProcessing ? 'Extracting Criteria...' : 'Extract Criteria'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setFile(null)}
                  disabled={isProcessing}
                >
                  Remove
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

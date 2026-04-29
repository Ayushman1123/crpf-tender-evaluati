import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { UploadSimple, FilePdf, FileDoc, Image, X, Plus, Spinner } from '@phosphor-icons/react'
import { syncBidderDocuments } from '@/lib/backendApi'
import type { BidderSubmission, ExtractedDocument } from '@/lib/types'

interface BidderUploadProps {
  tenderId: string | null
  onBiddersReady: (bidders: BidderSubmission[]) => void
  onRunEvaluation: () => void
  hasSubmissions: boolean
}

type UploadBidder = BidderSubmission & {
  backend_bidder_id?: string
}

export function BidderUpload({ tenderId, onBiddersReady, onRunEvaluation, hasSubmissions }: BidderUploadProps) {
  const [bidders, setBidders] = useState<UploadBidder[]>([])
  const [currentBidderName, setCurrentBidderName] = useState('')
  const [uploadingFiles, setUploadingFiles] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)

  const handleAddBidder = () => {
    if (!currentBidderName.trim()) {
      setError('Please enter a bidder name')
      return
    }

    const newBidder: BidderSubmission = {
      bidder_id: `bidder-${Date.now()}`,
      bidder_name: currentBidderName.trim(),
      documents: [],
      extracted_documents: []
    }

    const nextBidders = [...bidders, newBidder]
    setBidders(nextBidders)
    onBiddersReady(nextBidders)
    setCurrentBidderName('')
    setError(null)
  }

  const handleFileUpload = async (bidderId: string, files: FileList | null) => {
    if (!files) return

    setError(null)
    const filesArray = Array.from(files)
    const bidder = bidders.find(b => b.bidder_id === bidderId)
    if (!bidder) return

    if (!tenderId) {
      setError('Please upload and process the tender document before adding bidder files')
      return
    }

    setUploadingFiles(prev => ({ ...prev, [bidderId]: true }))

    try {
      const synced = await syncBidderDocuments(
        tenderId,
        bidder.bidder_name,
        filesArray,
        bidder.backend_bidder_id
      )

      const extractedDocs: ExtractedDocument[] = synced.extractedDocuments

      const updatedBidders = bidders.map(b =>
        b.bidder_id === bidderId
          ? {
              ...b,
              bidder_id: synced.bidderId,
              backend_bidder_id: synced.bidderId,
              documents: [...b.documents, ...filesArray],
              extracted_documents: [...(b.extracted_documents || []), ...extractedDocs]
            }
          : b
      )

      setBidders(updatedBidders)
      onBiddersReady(updatedBidders)
    } catch (err) {
      setError('Failed to process documents. Please try again.')
      console.error(err)
    } finally {
      setUploadingFiles(prev => ({ ...prev, [bidderId]: false }))
    }
  }

  const handleRemoveBidder = (bidderId: string) => {
    const updatedBidders = bidders.filter(b => b.bidder_id !== bidderId)
    setBidders(updatedBidders)
    onBiddersReady(updatedBidders)
  }

  const handleRemoveDocument = (bidderId: string, docIndex: number) => {
    const updatedBidders = bidders.map(b =>
      b.bidder_id === bidderId
        ? {
            ...b,
            documents: b.documents.filter((_, i) => i !== docIndex),
            extracted_documents: (b.extracted_documents || []).filter((_, i) => i !== docIndex)
          }
        : b
    )

    setBidders(updatedBidders)
    onBiddersReady(updatedBidders)
  }

  const getFileIcon = (file: File) => {
    if (file.type === 'application/pdf') return <FilePdf size={24} className="text-destructive" />
    if (file.type.startsWith('image/')) return <Image size={24} className="text-accent" />
    return <FileDoc size={24} className="text-primary" />
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Bidder Submissions</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Add bidders and upload their supporting documents
        </p>
      </div>

      <Card className="p-6">
        <div className="flex gap-2">
          <Input
            placeholder="Enter bidder company name"
            value={currentBidderName}
            onChange={(e) => setCurrentBidderName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddBidder()}
          />
          <Button onClick={handleAddBidder}>
            <Plus size={16} className="mr-2" />
            Add Bidder
          </Button>
        </div>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-4">
        {bidders.map((bidder) => (
          <Card key={bidder.bidder_id} className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-medium">{bidder.bidder_name}</h3>
                <p className="text-sm text-muted-foreground">
                  {bidder.documents.length} document{bidder.documents.length !== 1 ? 's' : ''} uploaded
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveBidder(bidder.bidder_id)}
              >
                <X size={16} />
              </Button>
            </div>

            <div className="space-y-3">
              {bidder.documents.map((file, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-muted rounded-md">
                  <div className="flex items-center gap-3">
                    {getFileIcon(file)}
                    <div>
                      <p className="text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(file.size / 1024).toFixed(2)} KB
                        {bidder.extracted_documents?.[index] && (
                          <span className="ml-2">
                            • OCR Confidence: {(bidder.extracted_documents[index].ocr_confidence * 100).toFixed(0)}%
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveDocument(bidder.bidder_id, index)}
                  >
                    <X size={16} />
                  </Button>
                </div>
              ))}

              <label htmlFor={`upload-${bidder.bidder_id}`}>
                <Button
                  asChild
                  variant="outline"
                  className="w-full"
                  disabled={uploadingFiles[bidder.bidder_id]}
                >
                  <span className="cursor-pointer">
                    {uploadingFiles[bidder.bidder_id] ? (
                      <>
                        <Spinner className="animate-spin mr-2" size={16} />
                        Processing Documents...
                      </>
                    ) : (
                      <>
                        <UploadSimple size={16} className="mr-2" />
                        Upload Documents (PDF, DOCX, Images)
                      </>
                    )}
                  </span>
                </Button>
              </label>
              <input
                id={`upload-${bidder.bidder_id}`}
                type="file"
                multiple
                accept=".pdf,.docx,image/*"
                className="hidden"
                onChange={(e) => handleFileUpload(bidder.bidder_id, e.target.files)}
              />
            </div>
          </Card>
        ))}
      </div>

      {bidders.length > 0 && (
        <Card className="p-6 bg-primary/5 border-primary">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">Ready to Evaluate</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {bidders.length} bidder{bidders.length !== 1 ? 's' : ''} with {bidders.reduce((sum, b) => sum + b.documents.length, 0)} total documents
              </p>
            </div>
            <Button size="lg" onClick={onRunEvaluation} disabled={!hasSubmissions}>
              Run Evaluation
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}

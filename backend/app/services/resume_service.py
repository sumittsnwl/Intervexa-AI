import io
import re
import logging
import fitz  # PyMuPDF
import docx  # python-docx

logger = logging.getLogger(__name__)

def clean_text(raw_text: str) -> str:
    """
    Sanitize raw text extracted from documents:
    - Normalizes newline characters (\r\n -> \n)
    - Removes non-printable or null characters
    - Normalizes horizontal spaces (tabs, multiple spaces -> single space)
    - Limits consecutive newlines to maximum of two to preserve block layout
    - Trims leading/trailing line spacing
    """
    # Remove null bytes or control characters
    text = raw_text.replace("\x00", "")
    
    # Normalize carriage returns
    text = re.sub(r"\r\n?", "\n", text)
    
    # Replace tabs with a single space
    text = re.sub(r"\t", " ", text)
    
    # Condense multiple horizontal spaces into a single space
    text = re.sub(r"[ ]+", " ", text)
    
    # Condense three or more newlines into double newlines (preserving paragraphs)
    text = re.sub(r"\n\s*\n+", "\n\n", text)
    
    # Clean leading and trailing whitespaces on each individual line
    lines = [line.strip() for line in text.split("\n")]
    text = "\n".join(lines)
    
    return text.strip()

def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract all text blocks from a PDF byte array using PyMuPDF."""
    text = ""
    try:
        with fitz.open(stream=file_bytes, filetype="pdf") as doc:
            for page in doc:
                text += page.get_text()
    except Exception as e:
        logger.error(f"Error extracting PDF text: {e}")
        raise ValueError(f"Failed to extract text from PDF: {str(e)}")
    return text

def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract paragraphs and table text from a DOCX byte array using python-docx."""
    try:
        doc = docx.Document(io.BytesIO(file_bytes))
        elements = []
        
        # 1. Parse standard text paragraphs
        for p in doc.paragraphs:
            if p.text.strip():
                elements.append(p.text)
                
        # 2. Parse structural text tables (often used for CV columns or formatting)
        for table in doc.tables:
            for row in table.rows:
                row_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                # Deduplicate contiguous identical cell text (due to cell merges)
                clean_row_text = []
                for val in row_text:
                    if not clean_row_text or clean_row_text[-1] != val:
                        clean_row_text.append(val)
                if clean_row_text:
                    elements.append(" | ".join(clean_row_text))
                    
        return "\n".join(elements)
    except Exception as e:
        logger.error(f"Error extracting DOCX text: {e}")
        raise ValueError(f"Failed to extract text from DOCX: {str(e)}")

def parse_resume_file(filename: str, file_bytes: bytes) -> str:
    """
    Dispatcher to route file extraction based on extension, 
    returning sanitized/cleaned text content.
    """
    ext = filename.split(".")[-1].lower()
    
    if ext == "pdf":
        raw_text = extract_text_from_pdf(file_bytes)
    elif ext in ["docx", "doc"]:
        raw_text = extract_text_from_docx(file_bytes)
    else:
        raise ValueError(f"Unsupported file format: {ext}. Only PDF and DOCX files are allowed.")
        
    return clean_text(raw_text)

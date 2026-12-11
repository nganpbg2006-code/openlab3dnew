export type Nucleotide = 'U' | 'C' | 'A' | 'G';
export type CodonRole = 'start' | 'stop' | 'coding';
export type CodonFilterMode = 'all' | 'start' | 'stop';

export interface CodonEntry {
  codon: string;
  first: Nucleotide;
  second: Nucleotide;
  third: Nucleotide;
  rowMajor: number;
  colMajor: number;
  subRow: number;
  mrnaFormatted: string;
  anticodon: string | null;
  anticodonFormatted: string;
  dnaTemplate: string;
  dnaTemplateFormatted: string;
  aminoAcidCode3: string;
  aminoAcidCode1: string;
  aminoAcidName: string;
  propertyGroup: string;
  role: CodonRole;
  synonyms: string[];
  roleSummary: string;
  keyColor: string;
  textColor: string;
}

export const NUCLEOTIDES: readonly Nucleotide[] = ['U', 'C', 'A', 'G'] as const;

export const NUCLEOTIDE_COLORS: Record<
  Nucleotide,
  { hex: string; darkHex: string; label: string; fullName: string }
> = {
  U: { hex: '#0D9488', darkHex: '#115E59', label: 'U', fullName: 'Uracil' },
  C: { hex: '#7C3AED', darkHex: '#5B21B6', label: 'C', fullName: 'Cytosine' },
  A: { hex: '#D97706', darkHex: '#92400E', label: 'A', fullName: 'Adenine' },
  G: { hex: '#DC2626', darkHex: '#991B1B', label: 'G', fullName: 'Guanine' },
};

export const CODON_KEY_COLORS = {
  start: '#581C87',
  stop: '#C2410C',
  codingPrimary: '#1E6B4D',
  codingAlt: '#267D5B',
} as const;

interface AminoAcidMeta {
  code3: string;
  code1: string;
  name: string;
  propertyGroup: string;
}

const AMINO_ACIDS: Record<string, AminoAcidMeta> = {
  Phe: { code3: 'Phe', code1: 'F', name: 'Phenylalanine', propertyGroup: 'Không phân cực (kỵ nước, nhân thơm)' },
  Leu: { code3: 'Leu', code1: 'L', name: 'Leucine', propertyGroup: 'Không phân cực (kỵ nước, mạch nhánh)' },
  Ile: { code3: 'Ile', code1: 'I', name: 'Isoleucine', propertyGroup: 'Không phân cực (kỵ nước, mạch nhánh)' },
  Met: { code3: 'Met', code1: 'M', name: 'Methionine', propertyGroup: 'Không phân cực (chứa lưu huỳnh) · Mã mở đầu' },
  Val: { code3: 'Val', code1: 'V', name: 'Valine', propertyGroup: 'Không phân cực (kỵ nước, mạch nhánh)' },
  Ser: { code3: 'Ser', code1: 'S', name: 'Serine', propertyGroup: 'Phân cực không tích điện (ưa nước)' },
  Pro: { code3: 'Pro', code1: 'P', name: 'Proline', propertyGroup: 'Không phân cực (vòng imino đặc biệt)' },
  Thr: { code3: 'Thr', code1: 'T', name: 'Threonine', propertyGroup: 'Phân cực không tích điện (ưa nước)' },
  Ala: { code3: 'Ala', code1: 'A', name: 'Alanine', propertyGroup: 'Không phân cực (kỵ nước, mạch ngắn)' },
  Tyr: { code3: 'Tyr', code1: 'Y', name: 'Tyrosine', propertyGroup: 'Phân cực không tích điện (nhân thơm)' },
  His: { code3: 'His', code1: 'H', name: 'Histidine', propertyGroup: 'Tích điện dương (tính bazơ yếu)' },
  Gln: { code3: 'Gln', code1: 'Q', name: 'Glutamine', propertyGroup: 'Phân cực không tích điện (nhóm amide)' },
  Asn: { code3: 'Asn', code1: 'N', name: 'Asparagine', propertyGroup: 'Phân cực không tích điện (nhóm amide)' },
  Lys: { code3: 'Lys', code1: 'K', name: 'Lysine', propertyGroup: 'Tích điện dương (tính bazơ mạnh)' },
  Asp: { code3: 'Asp', code1: 'D', name: 'Aspartic acid', propertyGroup: 'Tích điện âm (tính axit)' },
  Glu: { code3: 'Glu', code1: 'E', name: 'Glutamic acid', propertyGroup: 'Tích điện âm (tính axit)' },
  Cys: { code3: 'Cys', code1: 'C', name: 'Cysteine', propertyGroup: 'Phân cực (tạo cầu nối disulfide)' },
  Trp: { code3: 'Trp', code1: 'W', name: 'Tryptophan', propertyGroup: 'Không phân cực (nhân thơm indole)' },
  Arg: { code3: 'Arg', code1: 'R', name: 'Arginine', propertyGroup: 'Tích điện dương (tính bazơ mạnh)' },
  Gly: { code3: 'Gly', code1: 'G', name: 'Glycine', propertyGroup: 'Không phân cực (amino acid nhỏ nhất)' },
  Stop: { code3: 'Stop', code1: '—', name: 'Mã kết thúc', propertyGroup: 'Tín hiệu kết thúc dịch mã (không mã hóa amino acid)' },
};

const CODON_TO_AA: Record<string, string> = {
  UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser',
  UAU: 'Tyr', UAC: 'Tyr', UAA: 'Stop', UAG: 'Stop',
  UGU: 'Cys', UGC: 'Cys', UGA: 'Stop', UGG: 'Trp',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu',
  CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg',
  AUU: 'Ile', AUC: 'Ile', AUA: 'Ile', AUG: 'Met',
  ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  AGU: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg',
  GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val',
  GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

function complementRna(base: Nucleotide): Nucleotide {
  switch (base) {
    case 'U': return 'A';
    case 'A': return 'U';
    case 'C': return 'G';
    case 'G': return 'C';
  }
}

function complementDna(base: Nucleotide): 'A' | 'T' | 'C' | 'G' {
  switch (base) {
    case 'U': return 'A';
    case 'A': return 'T';
    case 'C': return 'G';
    case 'G': return 'C';
  }
}

const SYNONYM_MAP: Record<string, string[]> = {};
for (const first of NUCLEOTIDES) {
  for (const second of NUCLEOTIDES) {
    for (const third of NUCLEOTIDES) {
      const codon = `${first}${second}${third}`;
      const aa = CODON_TO_AA[codon];
      if (!SYNONYM_MAP[aa]) SYNONYM_MAP[aa] = [];
      SYNONYM_MAP[aa].push(codon);
    }
  }
}

function buildRoleSummary(codon: string, aa: AminoAcidMeta, synonyms: string[], role: CodonRole): string {
  if (role === 'start') {
    return 'Mã mở đầu duy nhất (Initiation): khởi phát quá trình dịch mã trên ribosome và đồng thời mã hóa Methionine (Met). Không có codon đồng nghĩa.';
  }
  if (role === 'stop') {
    const labelMap: Record<string, string> = {
      UAA: 'Ochre',
      UAG: 'Amber',
      UGA: 'Opal',
    };
    return `Mã kết thúc (${labelMap[codon] ?? 'Stop'}): không mã hóa amino acid. Khi ribosome gặp 1 trong 3 bộ ba UAA, UAG hoặc UGA, yếu tố giải phóng (RF) sẽ gắn vào để kết thúc tổng hợp chuỗi polypeptide.`;
  }
  if (synonyms.length === 1) {
    return `Đặc hiệu tuyệt đối: duy nhất bộ ba ${codon} mã hóa ${aa.name} (${aa.code3}), không có tính thoái hóa.`;
  }
  return `Tính thoái hóa của mã di truyền: có ${synonyms.length} bộ ba đồng nghĩa cùng mã hóa ${aa.name} (${aa.code3}).`;
}

export const CODON_LIST: CodonEntry[] = [];
export const CODON_MAP: Record<string, CodonEntry> = {};

NUCLEOTIDES.forEach((first, rowMajor) => {
  NUCLEOTIDES.forEach((second, colMajor) => {
    NUCLEOTIDES.forEach((third, subRow) => {
      const codon = `${first}${second}${third}`;
      const aaKey = CODON_TO_AA[codon];
      const aaMeta = AMINO_ACIDS[aaKey];
      const role: CodonRole =
        codon === 'AUG' ? 'start' : aaKey === 'Stop' ? 'stop' : 'coding';
      const synonyms = SYNONYM_MAP[aaKey];
      const dnaTemplate = `${complementDna(first)}${complementDna(second)}${complementDna(third)}`;
      const anticodon =
        role === 'stop'
          ? null
          : `${complementRna(first)}${complementRna(second)}${complementRna(third)}`;
      const useAltGreen = (rowMajor + colMajor) % 2 === 1;
      const keyColor =
        role === 'start'
          ? CODON_KEY_COLORS.start
          : role === 'stop'
            ? CODON_KEY_COLORS.stop
            : useAltGreen
              ? CODON_KEY_COLORS.codingAlt
              : CODON_KEY_COLORS.codingPrimary;

      const entry: CodonEntry = {
        codon,
        first,
        second,
        third,
        rowMajor,
        colMajor,
        subRow,
        mrnaFormatted: `5' - ${codon} - 3'`,
        anticodon,
        anticodonFormatted: anticodon
          ? `3' - ${anticodon} - 5'`
          : 'Không có tARN đối mã (RF)',
        dnaTemplate,
        dnaTemplateFormatted: `3' - ${dnaTemplate} - 5'`,
        aminoAcidCode3: aaMeta.code3,
        aminoAcidCode1: aaMeta.code1,
        aminoAcidName: aaMeta.name,
        propertyGroup: aaMeta.propertyGroup,
        role,
        synonyms,
        roleSummary: buildRoleSummary(codon, aaMeta, synonyms, role),
        keyColor,
        textColor: '#FFFFFF',
      };

      CODON_LIST.push(entry);
      CODON_MAP[codon] = entry;
    });
  });
});

export function matchesCodonFilter(entry: CodonEntry, filter: CodonFilterMode): boolean {
  if (filter === 'all') return true;
  if (filter === 'start') return entry.role === 'start';
  return entry.role === 'stop';
}

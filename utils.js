export function placeholderBuilder({ rows, columns }) {
    return rows.map((_, rowIndex) => {
        const rowArray = columns.map((_, colIndex) => `$${rowIndex * columns.length + colIndex + 1}`);
        const comaSeparatedRow = rowArray.join(', ');
        return `(${comaSeparatedRow})`;
    }).join(', ');
}
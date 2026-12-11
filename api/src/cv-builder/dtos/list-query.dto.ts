import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, PAGE_SIZE_MAX } from '../../constants';

export interface PaginatedResponseDto<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export class ListQueryDto {
  @Transform(({ value }) => Number(value ?? DEFAULT_PAGE))
  @IsInt()
  @Min(1)
  page: number = DEFAULT_PAGE;

  @Transform(({ value }) => Number(value ?? DEFAULT_PAGE_SIZE))
  @IsInt()
  @Min(1)
  @Max(PAGE_SIZE_MAX)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

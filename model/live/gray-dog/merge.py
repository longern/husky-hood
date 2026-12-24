"""Round a set of interlocking crown lobes into a single skin for mobile MToon."""
from types import SimpleNamespace
import numpy as np
from scipy.ndimage import gaussian_filter,binary_fill_holes,map_coordinates
from geometry import norm

def skin(locks,step=1.04,soft=1.96,count=17400):
    import vtk
    from vtk.util.numpy_support import numpy_to_vtk as tovtk, numpy_to_vtkIdTypeArray as ids, vtk_to_numpy as arr
    pos=np.vstack([g.p for g in locks])
    low=np.floor(pos.min(0))-10
    high=np.ceil(pos.max(0))+10
    size=np.ceil((high-low)/step).astype(int)
    field=np.zeros(tuple(size[::-1]),np.uint8)
    for g in locks:
        pts=vtk.vtkPoints()
        pts.SetData(tovtk(np.ascontiguousarray(g.p),deep=True))
        tr=vtk.vtkCellArray()
        tr.SetData(3,ids(np.ascontiguousarray(g.tris.ravel(),dtype=np.int64),deep=True))
        shape=vtk.vtkPolyData()
        shape.SetPoints(pts)
        shape.SetPolys(tr)
        carve=vtk.vtkPolyDataToImageStencil()
        carve.SetInputData(shape)
        carve.SetOutputSpacing(step,step,step)
        carve.SetOutputOrigin(*low)
        carve.SetOutputWholeExtent(0,size[0]-1,0,size[1]-1,0,size[2]-1)
        carve.Update()
        vox=vtk.vtkImageStencilToImage()
        vox.SetInputData(carve.GetOutput())
        vox.SetInsideValue(1)
        vox.SetOutsideValue(0)
        vox.SetOutputScalarTypeToUnsignedChar()
        vox.Update()
        field |= arr(vox.GetOutput().GetPointData().GetScalars()).reshape(field.shape)
    field=gaussian_filter(binary_fill_holes(field).astype('f4'),soft/step)
    grid=vtk.vtkImageData()
    grid.SetOrigin(*low)
    grid.SetSpacing(step,step,step)
    grid.SetDimensions(*size)
    grid.GetPointData().SetScalars(tovtk(field.ravel()))
    contour=vtk.vtkFlyingEdges3D()
    contour.SetInputData(grid)
    contour.SetValue(0,.435)
    contour.ComputeNormalsOff()
    contour.Update()
    biggest=vtk.vtkPolyDataConnectivityFilter()
    biggest.SetInputConnection(contour.GetOutputPort())
    biggest.SetExtractionModeToLargestRegion()
    biggest.Update()
    clean=vtk.vtkCleanPolyData()
    clean.SetInputConnection(biggest.GetOutputPort())
    clean.Update()
    relax=vtk.vtkWindowedSincPolyDataFilter()
    relax.SetInputConnection(clean.GetOutputPort())
    relax.SetNumberOfIterations(12)
    relax.SetPassBand(.14)
    relax.NormalizeCoordinatesOn()
    relax.Update()
    recut=vtk.vtkQuadricDecimation()
    recut.SetInputData(relax.GetOutput())
    recut.SetTargetReduction(max(0,1-count/relax.GetOutput().GetNumberOfPolys()))
    recut.VolumePreservationOn()
    recut.Update()
    mesh=recut.GetOutput()
    p=arr(mesh.GetPoints().GetData()).astype(float)
    tri=arr(mesh.GetPolys().GetConnectivityArray()).astype(int).reshape(-1,3)
    a,b,c=p[tri].swapaxes(0,1)
    unit=np.cross(b-a,c-a)
    assert np.einsum('ij,ij->',unit,a)>0
    n=np.zeros_like(p)
    for v in tri.T:np.add.at(n,v,unit)
    # Use the broader contour of the clump around the roots.
    # Fine bevels must not cast a second ink line across the white area.
    coarse=gaussian_filter(field,6.5/step)
    pc=(p-low)/step
    guide=norm(-np.array([map_coordinates(np.gradient(coarse,axis=k),pc.T[::-1],
                                        order=1,mode='nearest') for k in [2,1,0]]).T)
    n=norm(.38*norm(n)+.62*guide)
    for _ in range(3):
        accum=np.zeros_like(p)
        for k in tri.T:np.add.at(accum,k,n[tri].sum(1))
        n=norm(.28*n+.72*norm(accum))
    # No open seams or non-manifold edges in the white cap.
    edges=np.concatenate([tri[:,[i,(i+1)%3]] for i in range(3)])
    unique,counts=np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
    assert np.all(counts==2) and len(p)-len(unique)+len(tri)==2
    return SimpleNamespace(p=p,tris=tri,n=n)
